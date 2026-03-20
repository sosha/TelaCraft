// Prevents additional console window on Windows in release, DO NOT REMOVE!!
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use serde::{Serialize, Deserialize};
use tauri::{AppHandle, Manager, State, Emitter};
use std::path::{Path, PathBuf};
use std::env;
use tauri_plugin_shell::ShellExt;
use std::collections::HashMap;
use std::sync::Mutex;
use tauri_plugin_shell::process::{CommandChild, CommandEvent};
use tauri::menu::{Menu, MenuItem, Submenu, PredefinedMenuItem};

pub struct SidecarState {
    pub processes: Mutex<HashMap<String, CommandChild>>,
}

#[tauri::command]
async fn native_detect_project_type(path: String) -> String {
    let p = Path::new(&path);
    if p.join("package.json").exists() {
        "node".to_string()
    } else if p.join("wp-includes").exists() || p.join("wp-config-sample.php").exists() {
        "wordpress".to_string()
    } else if p.join("index.php").exists() || p.read_dir().map(|d| d.filter_map(|e| e.ok()).any(|e| e.path().extension().map(|s| s == "php").unwrap_or(false))).unwrap_or(false) {
        "php".to_string()
    } else {
        "none".to_string()
    }
}

async fn bootstrap_wordpress_sqlite(path: &Path) -> Result<(), String> {
    let wp_config = path.join("wp-config.php");
    let wp_content = path.join("wp-content");
    if wp_content.exists() {
        let db_php = wp_content.join("db.php");
        if !db_php.exists() {
            let sqlite_droplet_content = r#"<?php define('DB_TYPE', 'sqlite'); "#;
            let _ = std::fs::write(db_php, sqlite_droplet_content);
        }
    }
    Ok(())
}

#[tauri::command]
async fn native_start_server(app: AppHandle, state: State<'_, SidecarState>, runtime: String, path: String) -> Result<u16, String> {
    let shell = app.shell();
    
    // If a server is already running for this path, stop it
    native_stop_server(state.clone(), path.clone()).await.ok();

    let command = if runtime == "node" {
        shell.command("npm").args(["run", "dev"])
    } else if runtime == "php" {
        shell.command("php").args(["-S", "localhost:8080", "-t", "."])
    } else {
        return Err("Unsupported runtime".to_string());
    };

    let (mut rx, child) = command.current_dir(path.clone()).spawn().map_err(|e| e.to_string())?;

    let default_port = if runtime == "php" { 8080 } else { 5173 };
    let app_clone = app.clone();

    tauri::async_runtime::spawn(async move {
        while let Some(event) = rx.recv().await {
            match event {
                CommandEvent::Stdout(line) => {
                    let text = String::from_utf8_lossy(&line).to_string();
                    let _ = app_clone.emit("server-log", text);
                }
                CommandEvent::Stderr(line) => {
                    let text = String::from_utf8_lossy(&line).to_string();
                    let _ = app_clone.emit("server-log", format!("ERR: {}", text));
                }
                _ => {}
            }
        }
    });

    state.processes.lock().unwrap().insert(path, child);
    
    Ok(default_port)
}

#[tauri::command]
async fn native_stop_server(state: State<'_, SidecarState>, path: String) -> Result<(), String> {
    if let Some(child) = state.processes.lock().unwrap().remove(&path) {
        let _ = child.kill();
    }
    Ok(())
}

#[tauri::command]
async fn native_get_config() -> Result<serde_json::Value, String> {
    Ok(serde_json::json!({ "gemini_api_key": "" }))
}

#[tauri::command]
async fn native_update_config(_config: serde_json::Value) -> Result<(), String> {
    Ok(())
}

#[tauri::command]
async fn native_list_files(path: String) -> Result<Vec<HashMap<String, String>>, String> {
    let mut files = Vec::new();
    let root = Path::new(&path);
    if !root.exists() { return Err("Path does not exist".to_string()); }
    fn visit_dirs(dir: &Path, files: &mut Vec<HashMap<String, String>>, base: &Path) -> std::io::Result<()> {
        if dir.is_dir() {
            for entry in std::fs::read_dir(dir)? {
                let entry = entry?;
                let path = entry.path();
                let mut map = HashMap::new();
                map.insert("name".to_string(), entry.file_name().to_string_lossy().to_string());
                map.insert("path".to_string(), path.strip_prefix(base).unwrap_or(&path).to_string_lossy().to_string());
                map.insert("is_dir".to_string(), path.is_dir().to_string());
                files.push(map);
                if path.is_dir() { let _ = visit_dirs(&path, files, base); }
            }
        }
        Ok(())
    }
    let _ = visit_dirs(root, &mut files, root);
    Ok(files)
}

#[tauri::command]
async fn native_read_file(path: String) -> Result<String, String> {
    std::fs::read_to_string(path).map_err(|e| e.to_string())
}

#[tauri::command]
async fn native_save_file(path: String, content: String) -> Result<(), String> {
    std::fs::write(path, content).map_err(|e| e.to_string())
}

fn main() {
    tauri::Builder::default()
        .setup(|app| {
            let open_i = MenuItem::with_id(app, "open", "Open File", true, Some("CmdOrCtrl+O"))?;
            let save_i = MenuItem::with_id(app, "save", "Save File", true, Some("CmdOrCtrl+S"))?;
            let quit_i = MenuItem::with_id(app, "quit", "Quit", true, None::<&str>)?;
            let file_menu = Submenu::with_items(app, "File", true, &[
                &open_i, &save_i, &PredefinedMenuItem::separator(app)?, &quit_i,
            ])?;
            let menu = Menu::with_items(app, &[&file_menu])?;
            app.set_menu(menu)?;

            app.on_menu_event(move |app_handle, event| {
                match event.id.as_ref() {
                    "open" => { let _ = app_handle.emit("menu-open", ()); }
                    "save" => { let _ = app_handle.emit("menu-save", ()); }
                    "quit" => { std::process::exit(0); }
                    _ => {}
                }
            });
            Ok(())
        })
        .manage(SidecarState { processes: Mutex::new(HashMap::new()) })
        .plugin(tauri_plugin_single_instance::init(|_app, _args, _cwd| {}))
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .invoke_handler(tauri::generate_handler![
            native_detect_project_type, native_start_server, native_stop_server, native_get_config, native_update_config, native_list_files, native_read_file, native_save_file
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
