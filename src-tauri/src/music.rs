//! The listening room is created on demand. Closing it releases its WebView.
use std::sync::atomic::{AtomicBool, Ordering};
use tauri::{AppHandle, Manager, WebviewWindowBuilder};

pub static ROOM_OPEN: AtomicBool = AtomicBool::new(false);

#[tauri::command]
pub async fn open_music_room(app: AppHandle) -> Result<(), String> {
    let window = match app.get_webview_window("music") {
        Some(window) => window,
        None => {
            let config = app.config().app.windows.iter().find(|w| w.label == "music")
                .ok_or("Music window configuration is missing")?;
            let room = WebviewWindowBuilder::from_config(&app, config)
                .and_then(|builder| builder.build())
                .map_err(|e| e.to_string())?;
            ROOM_OPEN.store(true, Ordering::Relaxed);
            room.on_window_event(|event| {
                if matches!(event, tauri::WindowEvent::Destroyed) {
                    ROOM_OPEN.store(false, Ordering::Relaxed);
                }
            });
            room
        }
    };
    if let Some(monitor) = app.get_webview_window("main")
        .and_then(|w| w.current_monitor().ok().flatten()) {
        window.set_position(*monitor.position()).map_err(|e| e.to_string())?;
    }
    window.set_fullscreen(true).map_err(|e| e.to_string())?;
    window.show().map_err(|e| e.to_string())?;
    window.set_focus().map_err(|e| e.to_string())
}
