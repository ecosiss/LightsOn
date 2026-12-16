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

#[derive(Serialize, Debug, PartialEq, Hash)]
pub struct Zone {
    name: String,
    start: usize,
    count: usize,
}

#[derive(Serialize, Debug, PartialEq, Hash)]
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
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Frame {
    pub id: String,
    pub colors: Vec<[u8; 3]>,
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
    let nm = r.count(512)?;
    r.int()?;
    for _ in 0..nm {
        let mode = r.text()?;
        r.int()?;
        let flags = r.int()?;
        direct |= mode.eq_ignore_ascii_case("direct") && flags & 32 != 0;
        modes.push(mode);
        r.take(40)?;
        let colors = r.word()?;
        r.take(colors * 4)?;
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
    r.take(colors * 4)?;
    if !r.0.is_empty() {
        return Err(invalid());
    }
    if start != leds.len() {
        zones.clear()
    }
    direct &= !leds.is_empty() && colors == leds.len() && start == leds.len();
    let mut device = Device {
        id: String::new(),
        name,
        vendor,
        kind,
        firmware,
        modes,
        zones,
        leds,
        direct,
    };
    device.hash(&mut fingerprint);
    device.id = format!("rgb-{:016x}", fingerprint.finish());
    Ok(device)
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
                .position(|d| d.id == f.id && d.direct && d.leds.len() == f.colors.len())
                .ok_or_else(invalid)? as u32;
            if !seen.insert(index) {
                return Err(invalid());
            }
            let mut packet = ((6 + f.colors.len() * 4) as u32).to_le_bytes().to_vec();
            packet.extend((f.colors.len() as u16).to_le_bytes());
            for rgb in &f.colors {
                packet.extend(rgb);
                packet.push(0)
            }
            pending.push((index, packet));
        }
        for (index, packet) in pending {
            self.send(index, 1100, &[])?;
            self.send(index, 1050, &packet)?;
        }
        Ok(frames.len())
    }
}

#[cfg(test)]
mod tests;
