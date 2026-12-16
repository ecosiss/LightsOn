mod monitoring;
mod providers;
use providers::{Device, Frame, LightingProvider, OpenRgb};
use std::{io, sync::Mutex};
use tauri::{menu::MenuBuilder, tray::TrayIconBuilder, Manager};
use tauri_plugin_autostart::ManagerExt;
use tauri_plugin_dialog::DialogExt;

async fn sdk<T: Send + 'static>(
    op: impl FnOnce(&mut OpenRgb) -> io::Result<T> + Send + 'static,
) -> Result<T, String> {
    static BUS: Mutex<()> = Mutex::new(());
    tauri::async_runtime::spawn_blocking(move || {
        let _lock = BUS
            .try_lock()
            .map_err(|_| "SDK busy, try again".to_string())?;
        let mut sdk = OpenRgb::local().map_err(|e| format!("OpenRGB · {e}"))?;
        op(&mut sdk).map_err(|e| format!("SDK · {e}"))
    })
    .await
    .map_err(|e| e.to_string())?
}
#[tauri::command]
async fn discover() -> Result<Vec<Device>, String> {
    sdk(|client| client.discover()).await
}
#[tauri::command]
async fn apply(frames: Vec<Frame>) -> Result<usize, String> {
    sdk(move |client| client.apply(&frames)).await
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
        .run(tauri::generate_context!())
        .expect("Lights On could not open");
}
