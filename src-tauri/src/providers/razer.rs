//! Session-bus provider. Keep serial numbers and object paths in this module.
use super::*;
use dbus::blocking::{Connection, Proxy};

const BUS: &str = "org.razer";
const MISC: &str = "razer.device.misc";
const RGB: &str = "razer.device.lighting.chroma";
const DIM: &str = "razer.device.lighting.brightness";
const TIMEOUT: Duration = Duration::from_millis(900);

fn offline(_: dbus::Error) -> Error {
    Error::other("OpenRazer unavailable. Check the daemon and device permissions.")
}

fn connection() -> Result<Connection> {
    let c = Connection::new_session().map_err(offline)?;
    let (active,): (bool,) = c
        .with_proxy("org.freedesktop.DBus", "/org/freedesktop/DBus", TIMEOUT)
        .method_call("org.freedesktop.DBus", "NameHasOwner", (BUS,))
        .map_err(offline)?;
    if !active {
        return Err(Error::other("OpenRazer is not running"));
    }
    Ok(c)
}
pub fn running() -> bool {
    connection().is_ok()
}

fn read_device(proxy: &Proxy<&Connection>, serial: &str) -> Result<Option<Device>> {
    let (ids,): (Vec<i32>,) = proxy.method_call(MISC, "getVidPid", ()).map_err(offline)?;
    if ids != [0x1532, 0x02b0] {
        return Ok(None);
    }
    let (xml,): (String,) = proxy
        .method_call("org.freedesktop.DBus.Introspectable", "Introspect", ())
        .map_err(offline)?;
    let has = |method: &str| xml.contains(&format!("<method name=\"{method}\""));
    let (name,): (String,) = proxy
        .method_call(MISC, "getDeviceName", ())
        .map_err(offline)?;
    let (layout,): (String,) = proxy
        .method_call(MISC, "getKeyboardLayout", ())
        .unwrap_or_default();
    let (raw,): (String,) = proxy.method_call(RGB, "getEffect", ()).unwrap_or_default();
    let (colors,): (Vec<u8>,) = proxy
        .method_call(RGB, "getEffectColors", ())
        .unwrap_or_default();
    let brightness = proxy
        .method_call::<(f64,), _, _, _>(DIM, "getBrightness", ())
        .ok()
        .map(|(v,)| v.round().clamp(0., 100.) as u8);
    let mut fingerprint = DefaultHasher::new();
    (ids, serial).hash(&mut fingerprint);
    let mut effects = vec![];
    let mut current = None;
    for (method, label, value, color) in [
        ("setStatic", "Static", "static", true),
        ("setBreathSingle", "Breathing", "breathSingle", true),
        ("setSpectrum", "Color cycle", "spectrum", false),
        ("setWave", "Wave", "wave", false),
        ("setNone", "Lights off", "none", false),
    ] {
        if has(method) {
            if raw.eq_ignore_ascii_case(value) {
                current = Some(label.to_string());
            }
            effects.push(Effect {
                name: label,
                speed: false,
                color,
                brightness: has("setBrightness") && label != "Lights off",
            });
        }
    }
    Ok(Some(Device {
        id: format!("rz-{:016x}", fingerprint.finish()),
        name,
        kind: "keyboard".into(),
        vendor: "Razer".into(),
        firmware: String::new(),
        modes: vec![],
        direct: false,
        zones: vec![],
        leds: vec![],
        provider: "OpenRazer",
        product: format!("1532:02b0/{layout}"),
        native: vec![],
        values: vec![],
        effects,
        current,
        color: colors.get(..3).and_then(|c| c.try_into().ok()),
        brightness,
        native_dim: true,
    }))
}

pub struct Razer;
impl Razer {
    fn devices(&self, c: &Connection) -> Result<Vec<(String, Device)>> {
        let daemon = c.with_proxy(BUS, "/org/razer", TIMEOUT);
        let (devices,): (Vec<String>,) = daemon
            .method_call("razer.devices", "getDevices", ())
            .map_err(offline)?;
        if devices.len() > 32 {
            return Err(invalid());
        }
        if devices.len() > 1 {
            let (sync,): (bool,) = daemon
                .method_call("razer.devices", "getSyncEffects", ())
                .map_err(offline)?;
            if sync {
                return Err(Error::other(
                    "Disable effect synchronization in OpenRazer to control devices independently.",
                ));
            }
        }
        let mut result = vec![];
        for serial in devices {
            if serial.is_empty()
                || !serial
                    .bytes()
                    .all(|b| b.is_ascii_alphanumeric() || b == b'_')
            {
                continue;
            }
            let path = format!("/org/razer/device/{serial}");
            if let Some(device) = read_device(&c.with_proxy(BUS, path.as_str(), TIMEOUT), &serial)?
            {
                result.push((path, device));
            }
        }
        Ok(result)
    }
}
impl LightingProvider for Razer {
    fn discover(&mut self) -> Result<Vec<Device>> {
        Ok(self
            .devices(&connection()?)?
            .into_iter()
            .map(|(_, d)| d)
            .collect())
    }
    fn apply(&mut self, frames: &[Frame]) -> Result<usize> {
        let c = connection()?;
        let devices = self.devices(&c)?;
        let mut pending = vec![];
        let mut seen = HashSet::new();
        for f in frames {
            let (path, d) = devices
                .iter()
                .find(|(_, d)| d.id == f.id)
                .ok_or_else(invalid)?;
            let e = d
                .effects
                .iter()
                .find(|e| e.name == f.effect)
                .ok_or_else(invalid)?;
            if f.colors.len() != 1 || f.brightness > 100 || f.zone.is_some() || !seen.insert(&f.id)
            {
                return Err(invalid());
            }
            pending.push((c.with_proxy(BUS, path.as_str(), TIMEOUT), e, f));
        }
        for (p, e, f) in pending {
            let [r, g, b] = f.colors[0];
            let (): () = match e.name {
                "Static" => p.method_call(RGB, "setStatic", (r, g, b)),
                "Breathing" => p.method_call(RGB, "setBreathSingle", (r, g, b)),
                "Color cycle" => p.method_call(RGB, "setSpectrum", ()),
                "Wave" => p.method_call(RGB, "setWave", (1i32,)),
                "Lights off" => p.method_call(RGB, "setNone", ()),
                _ => return Err(invalid()),
            }
            .map_err(offline)?;
            if e.brightness {
                let (): () = p
                    .method_call(DIM, "setBrightness", (f64::from(f.brightness),))
                    .map_err(offline)?;
            }
        }
        Ok(frames.len())
    }
}
