//! A single customizable music window uses the native catalog and timing engine.
use orbix_native::{
    catalog::{Match, Song},
    win,
};
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use tauri::{AppHandle, Manager, WebviewWindowBuilder};

pub static ROOM_OPEN: AtomicBool = AtomicBool::new(false);
// Ignore stale artwork and lyric responses independently on rapid track changes.
static LYRICS: AtomicU64 = AtomicU64::new(0);
static ART: AtomicU64 = AtomicU64::new(0);

#[tauri::command]
pub async fn room_score(title: String, artist: String, duration_ms: i64) -> Result<Match, String> {
    let id = LYRICS.fetch_add(1, Ordering::Relaxed).wrapping_add(1);
    let song = Song::new(&title, &artist, duration_ms);
    tauri::async_runtime::spawn_blocking(move || {
        win::search_song(&song, || LYRICS.load(Ordering::Relaxed) == id).map_err(String::from)
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
pub async fn room_art(
    title: String,
    artist: String,
    duration_ms: i64,
) -> Result<tauri::ipc::Response, String> {
    let id = ART.fetch_add(1, Ordering::Relaxed).wrapping_add(1);
    let song = Song::new(&title, &artist, duration_ms);
    let data = tauri::async_runtime::spawn_blocking(move || {
        win::cover_bytes(&song, || ART.load(Ordering::Relaxed) == id)
    })
    .await
    .map_err(|e| e.to_string())?
    .unwrap_or_default();
    Ok(tauri::ipc::Response::new(data))
}

#[tauri::command]
pub fn room_local_score(
    lrc: String,
    duration_ms: i64,
) -> Result<orbix_native::score::Score, String> {
    if lrc.len() > 512 * 1024 {
        return Err("LRC exceeds 512 KB".into());
    }
    Ok(orbix_native::score::parse(
        &lrc,
        duration_ms.clamp(0, 86_400_000),
    ))
}

#[tauri::command]
pub fn room_compact(window: tauri::WebviewWindow, compact: bool) -> Result<(), String> {
    if window.label() != "music" {
        return Err("Music window only".into());
    }
    let mon = window
        .current_monitor()
        .map_err(|e| e.to_string())?
        .ok_or("Missing monitor")?;
    if compact {
        let width = (620. * mon.scale_factor())
            .round()
            .min(mon.size().width as f64) as u32;
        let height = (98. * mon.scale_factor()).round() as u32;
        let x = mon.position().x + ((mon.size().width - width) / 2) as i32;
        window.set_fullscreen(false).map_err(|e| e.to_string())?;
        window
            .set_size(tauri::PhysicalSize::new(width, height))
            .map_err(|e| e.to_string())?;
        window
            .set_position(tauri::PhysicalPosition::new(x, mon.position().y))
            .map_err(|e| e.to_string())?;
    } else {
        window
            .set_position(*mon.position())
            .map_err(|e| e.to_string())?;
        window.set_fullscreen(true).map_err(|e| e.to_string())?;
    }
    Ok(())
}

#[tauri::command]
pub async fn open_music_room(app: AppHandle) -> Result<(), String> {
    let window = match app.get_webview_window("music") {
        Some(window) => {
            window.show().map_err(|e| e.to_string())?;
            return window.set_focus().map_err(|e| e.to_string());
        }
        None => {
            let config = app
                .config()
                .app
                .windows
                .iter()
                .find(|w| w.label == "music")
                .ok_or("Music window configuration is missing")?;
            let room = WebviewWindowBuilder::from_config(&app, config)
                .and_then(|builder| builder.build())
                .map_err(|e| e.to_string())?;
            ROOM_OPEN.store(true, Ordering::Relaxed);
            room.on_window_event(|event| {
                if matches!(event, tauri::WindowEvent::Destroyed) {
                    ROOM_OPEN.store(false, Ordering::Relaxed);
                    LYRICS.fetch_add(1, Ordering::Relaxed);
                    ART.fetch_add(1, Ordering::Relaxed);
                }
            });
            room
        }
    };
    if let Some(monitor) = app
        .get_webview_window("main")
        .and_then(|w| w.current_monitor().ok().flatten())
    {
        window
            .set_position(*monitor.position())
            .map_err(|e| e.to_string())?;
    }
    window.set_fullscreen(true).map_err(|e| e.to_string())?;
    window.show().map_err(|e| e.to_string())?;
    window.set_focus().map_err(|e| e.to_string())
}
