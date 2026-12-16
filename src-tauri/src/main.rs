mod monitoring;
mod providers;
use providers::{Device, Frame, LightingProvider, OpenRgb};
use std::{io, sync::Mutex};
use tauri::{menu::MenuBuilder, tray::TrayIconBuilder, Manager};
use tauri_plugin_autostart::ManagerExt;
use tauri_plugin_dialog::DialogExt;

async fn sdk<T: Send + 'static>(
    op: impl FnOnce() -> io::Result<T> + Send + 'static,
) -> Result<T, String> {
    static BUS: Mutex<()> = Mutex::new(());
    tauri::async_runtime::spawn_blocking(move || {
        let _lock = BUS
            .try_lock()
            .map_err(|_| "SDK busy, try again".to_string())?;
        op().map_err(|e| e.to_string())
    })
    .await
    .map_err(|e| e.to_string())?
}
#[derive(Default, serde::Serialize)]
struct Discovery {
    devices: Vec<Device>,
    rgb_error: Option<String>,
    razer_error: Option<String>,
    openrgb: bool,
    openrazer: bool,
    hwmon: bool,
}
impl Discovery {
    fn add(&mut self, result: io::Result<Vec<Device>>) -> Option<String> {
        match result {
            Ok(devices) => {
                self.devices
                    .extend(devices.into_iter().filter(Device::relevant));
                None
            }
            Err(e) => Some(e.to_string()),
        }
    }
}
#[tauri::command]
async fn discover(rgb: bool, razer: bool) -> Result<Discovery, String> {
    sdk(move || {
        let mut data = Discovery::default();
        #[cfg(target_os = "linux")]
        {
            use std::path::Path;
            data.openrgb = Path::new("/usr/bin/openrgb").is_file();
            data.openrazer =
                Path::new("/usr/bin/openrazer-daemon").is_file() || providers::razer::running();
            data.hwmon = Path::new("/sys/class/hwmon").is_dir();
            if razer && data.openrazer {
                data.razer_error = data.add(providers::razer::Razer.discover());
            }
        }
        if rgb {
            data.rgb_error = data.add(OpenRgb::local().and_then(|mut c| c.discover()));
        }
        Ok(data)
    })
    .await
}
#[tauri::command]
async fn apply(frames: Vec<Frame>) -> Result<usize, String> {
    sdk(move || {
        if frames.is_empty() || frames.len() > 96 {
            return Err(io::Error::other("Invalid lighting selection"));
        }
        let (rgb, rz): (Vec<_>, Vec<_>) =
            frames.into_iter().partition(|f| f.id.starts_with("rgb-"));
        let mut count = 0;
        if !rz.is_empty() {
            #[cfg(target_os = "linux")]
            {
                count += providers::razer::Razer.apply(&rz)?;
            }
            #[cfg(not(target_os = "linux"))]
            return Err(io::Error::other("Unsupported provider"));
        }
        if !rgb.is_empty() {
            count += OpenRgb::local()
                .and_then(|mut c| c.apply(&rgb))
                .map_err(|e| {
                    io::Error::other(format!("OpenRGB: {e}. {count} OpenRazer request(s) sent."))
                })?;
        }
        Ok(count)
    })
    .await
}

#[cfg(target_os = "linux")]
static SERVER: Mutex<Option<std::process::Child>> = Mutex::new(None);
#[tauri::command]
async fn start_openrgb() -> Result<(), String> {
    #[cfg(target_os = "linux")]
    return sdk(|| {
        use std::process::{Command, Stdio};
        if OpenRgb::local().is_ok() {
            return Ok(());
        }
        let mut server = SERVER
            .lock()
            .map_err(|_| io::Error::other("OpenRGB is busy"))?;
        if let Some(child) = server.as_mut() {
            if child.try_wait()?.is_none() {
                return Err(io::Error::other(
                    "OpenRGB is starting. Refresh in a moment.",
                ));
            }
        }
        *server = Some(
            Command::new("/usr/bin/openrgb")
                .args([
                    "--server",
                    "--server-host",
                    "127.0.0.1",
                    "--server-port",
                    "6742",
                    "--noautoconnect",
                ])
                .stdin(Stdio::null())
                .stdout(Stdio::null())
                .stderr(Stdio::null())
                .spawn()?,
        );
        for _ in 0..32 {
            std::thread::sleep(std::time::Duration::from_millis(350));
            if OpenRgb::local().is_ok() {
                return Ok(());
            }
        }
        Err(io::Error::other(
            "SDK unavailable. In OpenRGB, enable the SDK server on 127.0.0.1:6742 and refresh.",
        ))
    })
    .await;
    #[cfg(not(target_os = "linux"))]
    Err("Start the SDK server in OpenRGB".into())
}
#[tauri::command]
fn startup(app: tauri::AppHandle, enable: Option<bool>) -> Result<bool, String> {
    let auto = app.autolaunch();
    if let Some(enable) = enable {
        if enable {
            auto.enable()
        } else {
            auto.disable()
        }
        .map_err(|e| e.to_string())?;
    }
    auto.is_enabled().map_err(|e| e.to_string())
}

#[tauri::command]
async fn running_apps(names: Vec<String>) -> Result<Vec<String>, String> {
    if names.len() > 64
        || names
            .iter()
            .any(|name| name.is_empty() || name.len() > 15 || name.contains(['/', '\n']))
    {
        return Err("Invalid process names".into());
    }
    #[cfg(target_os = "linux")]
    return tauri::async_runtime::spawn_blocking(move || {
        use std::{fs, os::unix::fs::MetadataExt};
        let uid = fs::metadata("/proc/self")?.uid();
        let mut found = Vec::new();
        for entry in fs::read_dir("/proc")?.flatten() {
            if entry.file_name().to_string_lossy().parse::<u32>().is_err()
                || !entry.metadata().is_ok_and(|meta| meta.uid() == uid)
            {
                continue;
            }
            if let Ok(comm) = fs::read_to_string(entry.path().join("comm")) {
                let app = comm.trim_end().to_owned();
                if names.contains(&app) && !found.contains(&app) {
                    found.push(app);
                }
            }
        }
        Ok::<_, io::Error>(found)
    })
    .await
    .map_err(|e| e.to_string())?
    .map_err(|e| e.to_string());
    #[cfg(not(target_os = "linux"))]
    Err("Linux only".into())
}

#[tauri::command]
async fn export_json(app: tauri::AppHandle, data: String, report: bool) -> Result<bool, String> {
    if data.len() > 1024 * 1024
        || !matches!(
            serde_json::from_str(&data),
            Ok(serde_json::Value::Object(_))
        )
    {
        return Err("Expected a JSON document under 1 MiB".into());
    }
    let name = if report {
        "lights-on-diagnostics.json"
    } else {
        "lights-on-profile.json"
    };
    let Some(file) = app
        .dialog()
        .file()
        .set_file_name(name)
        .add_filter("JSON", &["json"])
        .blocking_save_file()
    else {
        return Ok(false);
    };
    let path = file.into_path().map_err(|e| e.to_string())?;
    if path.extension().is_none_or(|x| x != "json") {
        return Err("Choose a .json file".into());
    }
    std::fs::write(path, data).map_err(|e| e.to_string())?;
    Ok(true)
}

fn show(app: &tauri::AppHandle) {
    if let Some(w) = app.get_webview_window("main") {
        let _ = w.show();
        let _ = w.unminimize();
        let _ = w.set_focus();
    }
}
fn main() {
    use tauri_plugin_window_state::{Builder, StateFlags};
    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _, _| show(app)))
        .plugin(
            Builder::default()
                .with_state_flags(StateFlags::SIZE | StateFlags::POSITION | StateFlags::MAXIMIZED)
                .build(),
        )
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_autostart::Builder::new().build())
        .invoke_handler(tauri::generate_handler![
            startup,
            running_apps,
            discover,
            start_openrgb,
            apply,
            monitoring::sample,
            export_json
        ])
        .setup(|app| {
            let menu = MenuBuilder::new(app)
                .text("show", "Show Lights On")
                .separator()
                .text("exit", "Quit")
                .build()?;
            TrayIconBuilder::new()
                .icon(app.default_window_icon().unwrap().clone())
                .tooltip("Lights On")
                .menu(&menu)
                .on_menu_event(|app, e| match e.id.as_ref() {
                    "show" => show(app),
                    "exit" => app.exit(0),
                    _ => (),
                })
                .build(app)?;
            Ok(())
        })
        .build(tauri::generate_context!())
        .expect("Lights On could not open")
        .run(|_app, _event| {
            #[cfg(target_os = "linux")]
            if let tauri::RunEvent::Exit = _event {
                if let Some(mut child) = SERVER.lock().ok().and_then(|mut s| s.take()) {
                    let _ = child.kill();
                    let _ = child.wait();
                }
            }
        });
}
