//! OpenRGB SDK protocol 3. One writer; no device paths or hosts from the WebView.
use serde::{Deserialize, Serialize};
use std::{
    collections::{hash_map::DefaultHasher, HashSet},
    hash::{Hash, Hasher},
    io::{Error, ErrorKind, Read, Result, Write},
    net::{SocketAddr, TcpStream},
    time::{Duration, Instant},
};

const VERSION: [u8; 4] = 3u32.to_le_bytes();
const LIMIT: usize = 4096;

#[cfg(target_os = "linux")]
pub mod razer;

#[derive(Serialize, Debug, PartialEq)]
pub struct Effect {
    name: &'static str,
    speed: bool,
    brightness: bool,
    color: bool,
}

#[derive(Debug, PartialEq)]
struct Mode {
    index: u32,
    name: &'static str,
    bytes: Vec<u8>,
    fields: usize,
    speed: Option<(u32, u32)>,
    brightness: Option<(u32, u32)>,
    per_led: bool,
}

fn effect_name(name: &str) -> Option<&'static str> {
    Some(match name.to_ascii_lowercase().as_str() {
        "breathing" => "Breathing",
        "rainbow" => "Rainbow",
        "spectrum cycle" | "color cycle" => "Color cycle",
        "wave" | "spectrum cycle wave" => "Wave",
        "off" => "Lights off",
        _ => return None,
    })
}

fn interpolate((a, b): (u32, u32), pct: u8) -> u32 {
    (a as f64 + (b as f64 - a as f64) * f64::from(pct) / 100.).round() as u32
}

impl Mode {
    fn packet(&self, f: &Frame) -> Vec<u8> {
        let mut data = self.bytes.clone();
        for (i, range, value) in [(8, self.speed, f.speed), (9, self.brightness, f.brightness)] {
            if let Some(range) = range {
                let offset = self.fields + 4 * i;
                data[offset..offset + 4].copy_from_slice(&interpolate(range, value).to_le_bytes());
            }
        }
        if self.per_led {
            // Some controllers advertise Direct but default to random color.
            let offset = self.fields + 44;
            data[offset..offset + 4].copy_from_slice(&1u32.to_le_bytes());
        } else if self.name == "Breathing" {
            let offset = self.fields + 50;
            data[offset..offset + 3].copy_from_slice(&f.colors[0]);
        }
        let mut packet = ((data.len() + 8) as u32).to_le_bytes().to_vec();
        packet.extend(self.index.to_le_bytes());
        packet.extend(data);
        packet
    }
}

#[derive(Serialize, Debug, PartialEq, Hash)]
pub struct Zone {
    name: String,
    start: usize,
    count: usize,
}

#[derive(Serialize, Debug, PartialEq)]
pub struct Device {
    id: String,
    name: String,
    vendor: String,
    firmware: String,
    kind: String,
    modes: Vec<String>,
    zones: Vec<Zone>,
    leds: Vec<String>,
    direct: bool,
    pub provider: &'static str,
    pub effects: Vec<Effect>,
    #[serde(skip)]
    native: Vec<Mode>,
    pub product: String,
    pub color: Option<[u8; 3]>,
    pub brightness: Option<u8>,
    pub native_dim: bool,
    pub current: Option<String>,
    #[serde(skip)]
    values: Vec<[u8; 3]>,
}

impl Device {
    pub fn relevant(&self) -> bool {
        !self.effects.is_empty()
            && !(self.provider == "OpenRGB"
                && (self.vendor.eq_ignore_ascii_case("razer")
                    || self.name.to_ascii_lowercase().starts_with("razer "))
                && razer_active())
    }
}

fn razer_active() -> bool {
    #[cfg(target_os = "linux")]
    return razer::running();
    #[cfg(not(target_os = "linux"))]
    false
}

#[derive(Deserialize, Default)]
#[serde(deny_unknown_fields)]
pub struct Frame {
    pub id: String,
    pub colors: Vec<[u8; 3]>,
    pub effect: String,
    pub speed: u8,
    pub brightness: u8,
    pub zone: Option<usize>,
}

pub trait LightingProvider {
    fn discover(&mut self) -> Result<Vec<Device>>;
    fn apply(&mut self, frames: &[Frame]) -> Result<usize>;
}

fn invalid() -> Error {
    Error::new(
        ErrorKind::InvalidData,
        "Invalid or outdated SDK data; refresh devices",
    )
}
fn number(bytes: &[u8]) -> Result<u32> {
    Ok(u32::from_le_bytes(bytes.try_into().map_err(|_| invalid())?))
}
struct Reader<'a>(&'a [u8]);
impl Reader<'_> {
    fn take(&mut self, n: usize) -> Result<&[u8]> {
        let (head, tail) = self.0.split_at_checked(n).ok_or_else(invalid)?;
        self.0 = tail;
        Ok(head)
    }
    fn word(&mut self) -> Result<usize> {
        Ok(u16::from_le_bytes(self.take(2)?.try_into().unwrap()) as usize)
    }
    fn int(&mut self) -> Result<usize> {
        Ok(number(self.take(4)?)? as usize)
    }
    fn count(&mut self, max: usize) -> Result<usize> {
        let n = self.word()?;
        if n > max {
            Err(invalid())
        } else {
            Ok(n)
        }
    }
    fn text(&mut self) -> Result<String> {
        let n = self.count(4096)?;
        let bytes = self.take(n)?.strip_suffix(&[0]).ok_or_else(invalid)?;
        Ok(String::from_utf8_lossy(bytes)
            .chars()
            .filter(|c| !c.is_control())
            .take(256)
            .collect())
    }
}

fn parse(bytes: &[u8]) -> Result<Device> {
    let mut r = Reader(bytes);
    if r.int()? != bytes.len() {
        return Err(invalid());
    }
    let kind = [
        "board", "memory", "gpu", "cooler", "strip", "keyboard", "mouse", "pad", "headset",
    ]
    .get(r.int()?)
    .unwrap_or(&"other")
    .to_string();
    let name = r.text()?;
    let vendor = r.text()?;
    r.text()?;
    let firmware = r.text()?;
    let mut fingerprint = DefaultHasher::new();
    r.text()?.hash(&mut fingerprint); // serial and location stay inside the provider
    r.text()?.hash(&mut fingerprint);
    let mut direct = false;
    let mut modes = vec![];
    let mut native = vec![];
    let nm = r.count(512)?;
    let active = r.int()?;
    for index in 0..nm {
        let begin = bytes.len() - r.0.len();
        let mode = r.text()?;
        let fields = bytes.len() - r.0.len() - begin;
        let mut attrs = [0u32; 12];
        for attr in &mut attrs {
            *attr = r.int()? as u32;
        }
        let flags = attrs[1];
        let is_direct = mode.eq_ignore_ascii_case("direct") && flags & 32 != 0;
        direct |= is_direct;
        let colors = r.word()?;
        r.take(colors * 4)?;
        modes.push(mode.clone());
        let explicit_direct = is_direct && flags & (128 | 16) != 0;
        if let Some(name) = explicit_direct
            .then_some("Static")
            .or_else(|| effect_name(&mode))
        {
            let per_led = is_direct || (name == "Breathing" && flags & 32 != 0);
            if name == "Breathing"
                && !per_led
                && !(attrs[11] == 2 && flags & 64 != 0 && colors == 1)
            {
                continue;
            }
            if !matches!(name, "Lights off" | "Breathing" | "Static") && !matches!(attrs[11], 0 | 3)
            {
                continue;
            }
            native.push(Mode {
                index: index as u32,
                name,
                fields,
                bytes: bytes[begin..bytes.len() - r.0.len()].to_vec(),
                speed: (flags & 1 != 0 && attrs[2] != attrs[3]).then_some((attrs[2], attrs[3])),
                brightness: (flags & 16 != 0 && attrs[4] != attrs[5])
                    .then_some((attrs[4], attrs[5])),
                per_led,
            })
        }
    }
    let mut zones = vec![];
    let mut start = 0;
    for _ in 0..r.count(512)? {
        let name = r.text()?;
        r.take(12)?;
        let count = r.int()?;
        if count > LIMIT {
            return Err(invalid());
        }
        let matrix = r.word()?;
        r.take(matrix)?;
        if count > 0 {
            zones.push(Zone { name, start, count });
            start += count;
        }
    }
    let mut leds = vec![];
    for _ in 0..r.count(LIMIT)? {
        leds.push(r.text()?);
        r.int()?;
    }
    let colors = r.word()?;
    let values: Vec<_> = r
        .take(colors * 4)?
        .as_chunks::<4>()
        .0
        .iter()
        .map(|c| [c[0], c[1], c[2]])
        .collect();
    if !r.0.is_empty() {
        return Err(invalid());
    }
    if start != leds.len() {
        zones.clear()
    }
    direct &= !leds.is_empty() && colors == leds.len() && start == leds.len();
    // Zone-only changes must not adjust another channel's hardware dimmer.
    if zones.len() != 1 || !direct {
        native.retain(|m| m.name != "Static");
    }
    let native_dim = native
        .iter()
        .any(|m| m.name == "Static" && m.brightness.is_some());
    // The version-one identity deliberately excludes mutable mode settings.
    (
        String::new(),
        &name,
        &vendor,
        &firmware,
        &kind,
        &modes,
        &zones,
        &leds,
        direct,
    )
        .hash(&mut fingerprint);
    let mut effects = vec![];
    if direct {
        effects.push(Effect {
            name: "Static",
            speed: false,
            brightness: true,
            color: true,
        });
    }
    for m in &native {
        if (m.per_led && !direct) || effects.iter().any(|e| e.name == m.name) {
            continue;
        }
        effects.push(Effect {
            name: m.name,
            speed: m.speed.is_some(),
            brightness: m.brightness.is_some(),
            color: m.name == "Breathing",
        });
    }
    if direct && !effects.iter().any(|e| e.name == "Lights off") {
        effects.push(Effect {
            name: "Lights off",
            color: false,
            brightness: false,
            speed: false,
        });
    }
    let current = modes
        .get(active)
        .and_then(|m| effect_name(m))
        .map(str::to_owned);
    let color = values
        .first()
        .copied()
        .filter(|c| *c != [0; 3] && values.iter().all(|v| v == c));
    Ok(Device {
        id: format!("rgb-{:016x}", fingerprint.finish()),
        name,
        vendor,
        kind,
        firmware,
        modes,
        zones,
        leds,
        direct,
        effects,
        native,
        provider: "OpenRGB",
        product: String::new(),
        color,
        brightness: None,
        native_dim,
        current,
        values,
    })
}

pub struct OpenRgb {
    stream: TcpStream,
    deadline: Instant,
}
impl OpenRgb {
    pub fn local() -> Result<Self> {
        Self::connect(([127, 0, 0, 1], 6742).into())
    }
    fn connect(addr: SocketAddr) -> Result<Self> {
        let stream = TcpStream::connect_timeout(&addr, Duration::from_millis(700))?;
        stream.set_write_timeout(Some(Duration::from_secs(1)))?;
        stream.set_nodelay(true)?;
        let mut client = Self {
            stream,
            deadline: Instant::now() + Duration::from_secs(6),
        };
        if number(&client.request(0, 40, &VERSION)?)? < 3 {
            return Err(Error::other("OpenRGB SDK v3 or newer required"));
        }
        client.send(0, 50, b"Lights On\0")?;
        Ok(client)
    }
    fn send(&mut self, index: u32, kind: u32, data: &[u8]) -> Result<()> {
        let mut packet = b"ORGB".to_vec();
        for n in [index, kind, data.len() as u32] {
            packet.extend(n.to_le_bytes());
        }
        packet.extend(data);
        self.stream.write_all(&packet)
    }
    fn read(&mut self, mut buffer: &mut [u8]) -> Result<()> {
        while !buffer.is_empty() {
            let left = self.deadline.saturating_duration_since(Instant::now());
            if left.is_zero() {
                return Err(ErrorKind::TimedOut.into());
            }
            self.stream
                .set_read_timeout(Some(left.min(Duration::from_secs(2))))?;
            let n = self.stream.read(buffer)?;
            if n == 0 {
                return Err(ErrorKind::UnexpectedEof.into());
            }
            buffer = &mut buffer[n..];
        }
        Ok(())
    }
    fn request(&mut self, index: u32, kind: u32, data: &[u8]) -> Result<Vec<u8>> {
        self.send(index, kind, data)?;
        let mut h = [0u8; 16];
        self.read(&mut h)?;
        let size = number(&h[12..])? as usize;
        if &h[0..4] != b"ORGB"
            || number(&h[4..8])? != index
            || number(&h[8..12])? != kind
            || size > 8 * 1024 * 1024
        {
            return Err(invalid());
        }
        let mut response = vec![0; size];
        self.read(&mut response)?;
        Ok(response)
    }
}
impl LightingProvider for OpenRgb {
    fn discover(&mut self) -> Result<Vec<Device>> {
        let count = number(&self.request(0, 0, &[])?)?;
        if count > 64 {
            return Err(invalid());
        }
        let mut list = vec![];
        let mut ids = HashSet::new();
        let mut total = 0;
        for i in 0..count {
            let d = parse(&self.request(i, 1, &VERSION)?)?;
            total += d.leds.len();
            if total > 16384 || !ids.insert(d.id.clone()) {
                return Err(invalid());
            }
            list.push(d)
        }
        Ok(list)
    }
    fn apply(&mut self, frames: &[Frame]) -> Result<usize> {
        if frames.is_empty() || frames.len() > 64 {
            return Err(invalid());
        }
        let devices = self.discover()?;
        let mut seen = HashSet::new();
        let mut pending = vec![];
        for f in frames {
            let index = devices
                .iter()
                .position(|d| {
                    d.id == f.id && d.relevant() && d.effects.iter().any(|e| e.name == f.effect)
                })
                .ok_or_else(invalid)? as u32;
            let device = &devices[index as usize];
            if !seen.insert(index)
                || f.speed > 100
                || f.brightness > 100
                || f.colors.is_empty()
                || f.colors.len() > LIMIT
            {
                return Err(invalid());
            }
            let mode = device
                .native
                .iter()
                .find(|m| m.name == f.effect)
                .or_else(|| {
                    if f.effect == "Lights off" {
                        device.native.iter().find(|m| m.name == "Static")
                    } else {
                        None
                    }
                });
            if let Some(m) = mode {
                if f.zone.is_some() {
                    return Err(invalid());
                }
                let packet = if f.effect == "Lights off" && m.name == "Static" {
                    m.packet(&Frame {
                        brightness: 0,
                        ..Default::default()
                    })
                } else {
                    m.packet(f)
                };
                pending.push((index, 1101, packet));
                if !m.per_led {
                    continue;
                }
            } else {
                pending.push((index, 1100, vec![]));
            }
            if !device.direct || device.leds.len() != f.colors.len() {
                return Err(invalid());
            }
            let mut colors = f.colors.clone();
            if let Some(z) = f.zone {
                let zone = device.zones.get(z).ok_or_else(invalid)?;
                if f.effect != "Static" {
                    return Err(invalid());
                }
                for (i, c) in colors.iter_mut().enumerate() {
                    if !(zone.start..zone.start + zone.count).contains(&i) {
                        *c = device.values[i]
                    }
                }
            }
            let mut packet = ((6 + colors.len() * 4) as u32).to_le_bytes().to_vec();
            packet.extend((colors.len() as u16).to_le_bytes());
            for rgb in &colors {
                packet.extend(rgb);
                packet.push(0)
            }
            pending.push((index, 1050, packet));
        }
        for (index, kind, packet) in pending {
            self.send(index, kind, &packet)?;
        }
        Ok(frames.len())
    }
}

#[cfg(test)]
mod tests;
