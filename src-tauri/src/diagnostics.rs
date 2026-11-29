//! Keep one small local diagnostic for unexpected exits. Exclude media and user data.
use std::path::PathBuf;
use std::time::{SystemTime, UNIX_EPOCH};

pub fn record(event: &str) {
    let Some(local) = std::env::var_os("LOCALAPPDATA") else { return };
    let dir = PathBuf::from(local).join("Orbix");
    if std::fs::create_dir_all(&dir).is_err() { return }
    let seconds = SystemTime::now().duration_since(UNIX_EPOCH).unwrap_or_default().as_secs();
    let _ = std::fs::write(dir.join("last-failure.txt"), format!("{seconds} UTC (Unix) | {event}\n"));
}

pub fn install() {
    let previous = std::panic::take_hook();
    std::panic::set_hook(Box::new(move |info| {
        if let Some(location) = info.location() {
            record(&format!("Native panic at {}:{}", location.file(), location.line()));
        } else {
            record("Native panic");
        }
        previous(info);
    }));
}
