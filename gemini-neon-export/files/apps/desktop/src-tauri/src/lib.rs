use std::fs;
use std::path::PathBuf;
use tauri::menu::{Menu, MenuItem, Submenu};
use tauri::tray::TrayIconBuilder;
use tauri::{Emitter, Manager, State};
use tauri_plugin_opener::OpenerExt;

struct TrayState {
    tray_id: &'static str,
}

fn kv_store_path(app: &tauri::AppHandle, key: &str, backup: bool) -> Result<PathBuf, String> {
    let dir = app.path().app_data_dir().map_err(|e| e.to_string())?;
    fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    let safe_key: String = key.chars().map(|c| if c.is_ascii_alphanumeric() || c == '_' || c == '-' { c } else { '_' }).collect();
    let suffix = if backup { ".bak.json" } else { ".json" };
    Ok(dir.join(format!("{safe_key}{suffix}")))
}

#[tauri::command]
fn read_app_kv(app: tauri::AppHandle, key: String) -> Result<Option<String>, String> {
    let path = kv_store_path(&app, &key, false)?;
    if path.exists() {
        return fs::read_to_string(path).map(Some).map_err(|e| e.to_string());
    }
    Ok(None)
}

#[tauri::command]
fn write_app_kv_backup(app: tauri::AppHandle, key: String, value: String) -> Result<bool, String> {
    let primary = kv_store_path(&app, &key, false)?;
    let backup = kv_store_path(&app, &key, true)?;
    if primary.exists() {
        let _ = fs::copy(&primary, &backup);
    }
    fs::write(&primary, value).map_err(|e| e.to_string())?;
    Ok(true)
}

#[tauri::command]
fn remove_app_kv(app: tauri::AppHandle, key: String) -> Result<bool, String> {
    let primary = kv_store_path(&app, &key, false)?;
    if primary.exists() {
        fs::remove_file(primary).map_err(|e| e.to_string())?;
    }
    Ok(true)
}

#[tauri::command]
fn open_native_asset(app: tauri::AppHandle, rel_path: String) -> Result<bool, String> {
    let clean = rel_path.trim_start_matches("../").trim_start_matches('/');
    let res_dir = app.path().resource_dir().map_err(|e| e.to_string())?;
    let target = res_dir.join("dist").join(clean);
    let path_str = target.to_string_lossy().to_string();
    app.opener().open_path(path_str, None::<&str>).map_err(|e| e.to_string())?;
    Ok(true)
}

#[tauri::command]
fn update_pomodoro_tray(app: tauri::AppHandle, state: State<'_, TrayState>, label: String, course: String, running: bool) -> Result<bool, String> {
    if let Some(tray) = app.tray_by_id(state.tray_id) {
        let status = if running {
            format!("Chaitanya Saraswati — {course} Focus {label}")
        } else {
            format!("Chaitanya Saraswati — Timer {label} (Paused)")
        };
        let _ = tray.set_tooltip(Some(status));
    }
    Ok(true)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_notification::init())
        .manage(TrayState { tray_id: "cs-main-tray" })
        .setup(|app| {
            let open_item = MenuItem::with_id(app, "open_portal", "Open Portal", true, None::<&str>)?;
            let cram_item = MenuItem::with_id(app, "nav_cram", "Panic Mode Sprint", true, None::<&str>)?;
            let quit_item = MenuItem::with_id(app, "quit_app", "Quit", true, None::<&str>)?;
            let nav_sub = Submenu::with_items(app, "Navigate", true, &[&open_item, &cram_item, &quit_item])?;
            let menu = Menu::with_items(app, &[&nav_sub])?;
            app.set_menu(menu)?;

            let tray_menu = Menu::with_items(app, &[&open_item, &cram_item, &quit_item])?;
            let _tray = TrayIconBuilder::with_id("cs-main-tray")
                .menu(&tray_menu)
                .tooltip("Chaitanya Saraswati — CBIT R26 Study Portal")
                .on_menu_event(|app_handle, ev| match ev.id.as_ref() {
                    "open_portal" => {
                        if let Some(win) = app_handle.get_webview_window("main") {
                            let _ = win.show();
                            let _ = win.set_focus();
                        }
                    }
                    "nav_cram" => {
                        let _ = app_handle.emit("cs-menu-nav", "pages/cram.html");
                    }
                    "quit_app" => app_handle.exit(0),
                    _ => {}
                })
                .build(app)?;

            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            read_app_kv,
            write_app_kv_backup,
            remove_app_kv,
            open_native_asset,
            update_pomodoro_tray
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
