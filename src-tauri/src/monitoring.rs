use serde::Serialize;
use std::{fs, path::Path, sync::Mutex};

#[derive(Serialize, Debug)]
pub struct Sensor {
    id: String,
    name: String,
    unit: String,
    value: Option<f64>,
}
#[derive(Serialize, Default)]
pub struct Snapshot {
    sensors: Vec<Sensor>,
    denied: usize,
}
type Cpu = Option<(u64, u64)>;

fn read(file: impl AsRef<Path>) -> Option<String> {
    fs::read_to_string(file).ok().map(|s| s.trim().to_string())
}
fn value(file: impl AsRef<Path>) -> Option<f64> {
    read(file)?.parse().ok()
}
fn valid(v: f64, temp: bool) -> bool {
    if temp {
        (-50.0..=160.0).contains(&v)
    } else {
        (0.0..=100000.0).contains(&v)
    }
}
impl Snapshot {
    fn add(&mut self, id: String, name: String, unit: &str, value: Option<f64>) {
        self.sensors.push(Sensor {
            id,
            name,
            unit: unit.into(),
            value: value.filter(|v| v.is_finite()),
        })
    }
    fn hwmon(&mut self, root: &Path) {
        for chip in fs::read_dir(root).into_iter().flatten().flatten() {
            let dir = chip.path();
            let prefix = chip.file_name().to_string_lossy().into_owned();
            let label = read(dir.join("name")).unwrap_or_else(|| prefix.clone());
            let Ok(entries) = fs::read_dir(&dir) else {
                self.denied += 1;
                continue;
            };
            for entry in entries.flatten() {
                let file = entry.file_name();
                let Some(stem) = file.to_str().and_then(|s| s.strip_suffix("_input")) else {
                    continue;
                };
                let temp = stem.starts_with("temp");
                if !temp && !stem.starts_with("fan") {
                    continue;
                }
                let Ok(raw) = fs::read_to_string(entry.path()) else {
                    self.denied += 1;
                    continue;
                };
                let name = read(dir.join(format!("{stem}_label"))).unwrap_or_else(|| stem.into());
                let fault = value(dir.join(format!("{stem}_fault"))).unwrap_or(0.) != 0.;
                let v = raw
                    .trim()
                    .parse::<f64>()
                    .ok()
                    .map(|v| if temp { v / 1000. } else { v })
                    .filter(|v| !fault && valid(*v, temp));
                self.add(
                    format!("{prefix}:{label}:{stem}"),
                    format!("{label} · {name}"),
                    if temp { "°C" } else { "RPM" },
                    v,
                );
            }
        }
    }
    fn system(&mut self, previous: &Mutex<Cpu>) {
        if let Some(raw) = read("/proc/stat") {
            let ticks: Vec<u64> = raw
                .split_whitespace()
                .skip(1)
                .take(8)
                .filter_map(|v| v.parse().ok())
                .collect();
            if ticks.len() == 8 {
                let total = ticks.iter().sum();
                let idle = ticks[3] + ticks[4];
                if let Ok(mut prev) = previous.lock() {
                    let load = prev.replace((total, idle)).and_then(|(t, i)| {
                        let elapsed = total.checked_sub(t)?;
                        let busy = elapsed.checked_sub(idle.checked_sub(i)?)?;
                        (elapsed > 0).then_some(busy as f64 * 100. / elapsed as f64)
                    });
                    self.add("cpu".into(), "CPU utilization".into(), "%", load)
                }
            }
        }
        if let Some(mem) = read("/proc/meminfo") {
            let field = |k: &str| {
                mem.lines()
                    .find(|s| s.starts_with(k))?
                    .split_whitespace()
                    .nth(1)?
                    .parse::<f64>()
                    .ok()
            };
            if let (Some(total), Some(free)) = (field("MemTotal:"), field("MemAvailable:")) {
                self.add(
                    "ram".into(),
                    "System memory used".into(),
                    "GiB",
                    Some((total - free) / 1048576.),
                );
            }
        }
        for card in fs::read_dir("/sys/class/drm")
            .into_iter()
            .flatten()
            .flatten()
        {
            let id = card.file_name().to_string_lossy().into_owned();
            if !id.starts_with("card") || id.contains('-') {
                continue;
            }
            for (field, label, unit, div) in [
                ("gpu_busy_percent", "utilization", "%", 1.),
                ("mem_info_vram_used", "VRAM used", "GiB", 1073741824.),
            ] {
                if let Some(v) = value(card.path().join("device").join(field)) {
                    self.add(
                        format!("{id}:{field}"),
                        format!("GPU {id} · {label}"),
                        unit,
                        Some(v / div),
                    )
                }
            }
        }
    }
}
#[tauri::command]
pub async fn sample() -> std::result::Result<Snapshot, String> {
    static LAST: Mutex<Cpu> = Mutex::new(None);
    tauri::async_runtime::spawn_blocking(|| {
        let mut result = Snapshot::default();
        result.system(&LAST);
        result.hwmon(Path::new("/sys/class/hwmon"));
        result.sensors.sort_by(|a, b| a.name.cmp(&b.name));
        result
    })
    .await
    .map_err(|e| e.to_string())
}

#[test]
fn hwmon_faults_and_units() {
    let root = std::env::temp_dir().join(format!("lo-test-{}", std::process::id()));
    let chip = root.join("hwmon0");
    fs::create_dir_all(&chip).unwrap();
    for (file, v) in [
        ("temp1_input", "36125"),
        ("fan1_input", "0"),
        ("fan2_input", "900"),
        ("fan2_fault", "1"),
        ("temp2_input", "999999"),
        ("pwm1", "123"),
    ] {
        fs::write(chip.join(file), v).unwrap();
    }
    let mut s = Snapshot::default();
    s.hwmon(&root);
    assert_eq!(s.sensors.len(), 4);
    let get = |key: &str| {
        s.sensors
            .iter()
            .find(|x| x.id.ends_with(key))
            .unwrap()
            .value
    };
    assert_eq!(get("temp1"), Some(36.125));
    assert_eq!(get("fan1"), Some(0.));
    assert_eq!(get("fan2"), None);
    assert_eq!(get("temp2"), None);
    assert_eq!(read(chip.join("pwm1")).unwrap(), "123");
    fs::remove_dir_all(root).unwrap();
}
