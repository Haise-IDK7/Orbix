//! Blocking OS and network calls run off the render thread.
use crate::{
    catalog::{self, Song},
    online::{self, Response},
    scene::Action,
};
use std::{
    ffi::c_void,
    sync::{
        atomic::{AtomicU64, Ordering},
        mpsc::*,
        Arc,
    },
    thread,
    time::{Duration, Instant},
};
use windows::{
    core::{w, HSTRING, PCWSTR},
    Graphics::Imaging::*,
    Media::Control::*,
    Win32::{Networking::WinHttp::*, System::WinRT::*},
};

struct Handle(*mut c_void);
impl Handle {
    fn new(p: *mut c_void) -> Result<Self, &'static str> {
        if p.is_null() {
            Err("Error de conexión")
        } else {
            Ok(Self(p))
        }
    }
}
impl Drop for Handle {
    fn drop(&mut self) {
        unsafe {
            let _ = WinHttpCloseHandle(self.0);
        }
    }
}
fn get(host: &str, path: &str) -> Response {
    String::from_utf8(download(host, path)?).map_err(|_| "Respuesta no válida")
}
fn download(host: &str, path: &str) -> Result<Vec<u8>, &'static str> {
    const NETWORK: &str = "Servicio no disponible. Comprueba tu conexión";
    unsafe {
        let session = Handle::new(WinHttpOpen(
            w!("Orbix Native (https://github.com/Haise-IDK7/Orbix)"),
            WINHTTP_ACCESS_TYPE_AUTOMATIC_PROXY,
            PCWSTR::null(),
            PCWSTR::null(),
            0,
        ))?;
        WinHttpSetTimeouts(session.0, 3500, 4500, 5500, 6500).map_err(|_| NETWORK)?;
        let conn = Handle::new(WinHttpConnect(session.0, &HSTRING::from(host), 443, 0))?;
        let req = Handle::new(WinHttpOpenRequest(
            conn.0,
            w!("GET"),
            &HSTRING::from(path),
            PCWSTR::null(),
            PCWSTR::null(),
            std::ptr::null(),
            WINHTTP_FLAG_SECURE,
        ))?;
        WinHttpSendRequest(req.0, None, None, 0, 0, 0).map_err(|_| NETWORK)?;
        WinHttpReceiveResponse(req.0, std::ptr::null_mut()).map_err(|_| NETWORK)?;
        let mut code = 0u32;
        WinHttpQueryHeaders(
            req.0,
            WINHTTP_QUERY_STATUS_CODE | WINHTTP_QUERY_FLAG_NUMBER,
            PCWSTR::null(),
            Some((&mut code as *mut u32).cast()),
            &mut 4,
            std::ptr::null_mut(),
        )
        .map_err(|_| NETWORK)?;
        if code == 429 {
            return Err("Límite de solicitudes del servicio");
        }
        if code != 200 {
            return Err(NETWORK);
        }
        let mut data = Vec::new();
        let mut block = [0u8; 16384];
        loop {
            let mut read = 0;
            WinHttpReadData(
                req.0,
                block.as_mut_ptr().cast(),
                block.len() as u32,
                &mut read,
            )
            .map_err(|_| NETWORK)?;
            if read == 0 {
                break;
            }
            if data.len() + read as usize > 4 * 1024 * 1024 {
                return Err("Respuesta demasiado grande");
            }
            data.extend_from_slice(&block[..read as usize])
        }
        Ok(data)
    }
}
pub struct Snapshot {
    pub title: String,
    pub artist: String,
    pub app: String,
    pub duration: i64,
    pub position: i64,
    pub rate: f64,
    pub playing: bool,
    pub art: Option<Vec<u8>>,
    pub stamp: i64,
}
fn cover(
    p: &GlobalSystemMediaTransportControlsSessionMediaProperties,
) -> windows::core::Result<Vec<u8>> {
    let stream = p.Thumbnail()?.OpenReadAsync()?.get()?;
    if stream.Size()? > 16 * 1024 * 1024 {
        return Ok(Vec::new());
    }
    let decoder = BitmapDecoder::CreateAsync(&stream)?.get()?;
    decode(&decoder)
}
fn decode(decoder: &BitmapDecoder) -> windows::core::Result<Vec<u8>> {
    let (w, h) = (decoder.PixelWidth()?, decoder.PixelHeight()?);
    if w == 0 || h == 0 || w.max(h) > 8192 {
        return Ok(Vec::new());
    }
    let side = w.min(h).min(1600);
    let transform = BitmapTransform::new()?;
    let width = w * side / w.min(h);
    let height = h * side / w.min(h);
    transform.SetScaledWidth(width)?;
    transform.SetScaledHeight(height)?;
    transform.SetBounds(BitmapBounds {
        X: (width - side) / 2,
        Y: (height - side) / 2,
        Width: side,
        Height: side,
    })?;
    transform.SetInterpolationMode(BitmapInterpolationMode::Fant)?;

    let data = decoder
        .GetPixelDataTransformedAsync(
            BitmapPixelFormat::Bgra8,
            BitmapAlphaMode::Premultiplied,
            &transform,
            ExifOrientationMode::IgnoreExifOrientation,
            ColorManagementMode::DoNotColorManage,
        )?
        .get()?;
    Ok(data.DetachPixelData()?.to_vec())
}
pub fn search_song(
    song: &Song,
    live: impl Fn() -> bool + Sync,
) -> Result<catalog::Match, &'static str> {
    catalog::search(song, |host, path| {
        if live() {
            get(host, path)
        } else {
            Err("Cancelled")
        }
    })
}

// Return the original, bounded JPEG for WebView2. The standalone renderer
// decodes the same bytes with Windows Imaging instead of crossing IPC.
pub fn cover_bytes(song: &Song, live: impl Fn() -> bool) -> Option<Vec<u8>> {
    let body = get("api.deezer.com", &song.query()).ok()?;
    let url = song.art(&body).or_else(|| {
        // YouTube may publish the uploader instead of the recording artist.
        // Retry by title only when the recording length can disambiguate.
        if !live() || song.artist.is_empty() || song.duration <= 0 {
            return None;
        }
        let by_title = Song {
            artist: String::new(),
            ..song.clone()
        };
        by_title.art(&get("api.deezer.com", &by_title.query()).ok()?)
    })?;
    let (host, path) = url.strip_prefix("https://")?.split_once('/')?;
    if !live() {
        return None;
    }
    let bytes = download(host, &format!("/{path}")).ok()?;
    (bytes.starts_with(&[0xff, 0xd8, 0xff]) && live()).then_some(bytes)
}
fn hd_cover(song: &Song, live: impl Fn() -> bool) -> Option<Vec<u8>> {
    use windows::Storage::Streams::{DataWriter, InMemoryRandomAccessStream};
    let bytes = cover_bytes(song, live)?;
    let stream = InMemoryRandomAccessStream::new().ok()?;
    let writer = DataWriter::CreateDataWriter(&stream).ok()?;
    writer.WriteBytes(&bytes).ok()?;
    writer.StoreAsync().ok()?.get().ok()?;
    writer.DetachStream().ok()?;
    stream.Seek(0).ok()?;
    let decoder = BitmapDecoder::CreateAsync(&stream).ok()?.get().ok()?;
    let pixels = decode(&decoder).ok()?;
    (pixels.len() >= 800 * 800 * 4).then_some(pixels)
}
type Manager = GlobalSystemMediaTransportControlsSessionManager;
type Session = GlobalSystemMediaTransportControlsSession;
fn snapshot(
    session: &Session,
    previous: &mut String,
    start: Instant,
) -> windows::core::Result<Snapshot> {
    let props = session.TryGetMediaPropertiesAsync()?.get()?;
    let title = props.Title()?.to_string();
    let artist = props.Artist()?.to_string();
    let app = session.SourceAppUserModelId()?.to_string();
    let key = format!("{app}\n{artist}\n{title}");
    let art = if *previous != key {
        *previous = key;
        Some(cover(&props).unwrap_or_default())
    } else {
        None
    };
    let info = session.GetPlaybackInfo()?;
    let playing =
        info.PlaybackStatus()? == GlobalSystemMediaTransportControlsSessionPlaybackStatus::Playing;
    let rate = info
        .PlaybackRate()
        .and_then(|r| r.Value())
        .ok()
        .filter(|r| *r > 0. && *r < 8.)
        .unwrap_or(1.);
    let (duration, position) = session
        .GetTimelineProperties()
        .and_then(|tl| {
            let duration = tl.EndTime()?.Duration / 10000;
            let pos = tl.Position()?.Duration / 10000;
            // Some players only publish an anchor when their state changes.
            // Extrapolate from its UTC FILETIME, including when attaching mid-song.
            let updated = tl.LastUpdatedTime().map(|t| t.UniversalTime).unwrap_or(0);
            let now =
                unsafe { windows::Win32::System::SystemInformation::GetSystemTimeAsFileTime() };
            let ticks = ((now.dwHighDateTime as i64) << 32) | now.dwLowDateTime as i64;
            let age = ticks.saturating_sub(updated) / 10000;
            let estimate = pos.saturating_add((age as f64 * rate) as i64);
            let position = if playing && age > 0 && estimate <= duration {
                estimate
            } else {
                pos
            };
            Ok((duration, position))
        })
        .unwrap_or_default();
    Ok(Snapshot {
        title,
        artist,
        app,
        duration: duration.max(0),
        position: position.max(0),
        playing,
        rate,
        art,
        stamp: start.elapsed().as_millis() as i64,
    })
}
fn control(s: &Session, a: Action) -> windows::core::Result<bool> {
    match a {
        Action::Next => s.TrySkipNextAsync()?.get(),
        Action::Prev => s.TrySkipPreviousAsync()?.get(),
        Action::Toggle => s.TryTogglePlayPauseAsync()?.get(),
        Action::Seek(t) => s
            .TryChangePlaybackPositionAsync(
                (s.GetTimelineProperties()?.EndTime()?.Duration as f64 * t as f64) as i64,
            )?
            .get(),
        _ => Ok(false),
    }
}
pub enum Event {
    Media(Option<Snapshot>),
    Art(u64, Vec<u8>),
    Lyrics(u64, Result<catalog::Match, &'static str>),
    Translation(u64, Result<Vec<String>, &'static str>),
    Failed,
}
pub enum Job {
    Lyrics(Song),
    Translation(Vec<String>, String),
}
pub struct Workers {
    pub events: Receiver<Event>,
    pub controls: SyncSender<Action>,
    art_gen: Arc<AtomicU64>,
    covers: Sender<(u64, Song)>,
    gen: Arc<AtomicU64>,
    jobs: Sender<(u64, Job)>,
}
impl Workers {
    pub fn reset_cover(&self) {
        self.art_gen.fetch_add(1, Ordering::Relaxed);
    }
    pub fn cover_id(&self) -> u64 {
        self.art_gen.load(Ordering::Relaxed)
    }
    pub fn fetch_cover(&self, song: Song) {
        let _ = self.covers.send((self.cover_id(), song));
    }
    pub fn cancel(&self) {
        self.gen.fetch_add(1, Ordering::Relaxed);
    }
    pub fn current(&self) -> u64 {
        self.gen.load(Ordering::Relaxed)
    }
    pub fn submit(&self, job: Job) {
        self.cancel();
        let _ = self.jobs.send((self.current(), job));
    }
    pub fn new(start: Instant) -> Self {
        let (tx, events) = sync_channel(8);
        let (controls, rx) = sync_channel(8);
        let (jobs, queue) = channel::<(u64, Job)>();
        let gen = Arc::new(AtomicU64::new(0));
        let generation = gen.clone();
        let media = tx.clone();
        let (covers, requests) = channel::<(u64, Song)>();
        let art_gen = Arc::new(AtomicU64::new(0));
        let current = art_gen.clone();
        let art_tx = tx.clone();
        thread::spawn(move || {
            let _com = unsafe { RoInitialize(RO_INIT_MULTITHREADED) };
            for (id, song) in requests {
                let live = || id == current.load(Ordering::Relaxed);
                if !live() {
                    continue;
                }
                if let Some(pixels) = hd_cover(&song, live) {
                    if live() && art_tx.send(Event::Art(id, pixels)).is_err() {
                        break;
                    }
                }
            }
        });
        thread::spawn(move || {
            let _com = unsafe { RoInitialize(RO_INIT_MULTITHREADED) };
            let mut manager = None;
            let mut key = String::new();
            let mut misses = 0usize;
            let mut command = None;
            loop {
                if manager.is_none() {
                    manager = Manager::RequestAsync().and_then(|r| r.get()).ok()
                }
                let session = manager.as_ref().and_then(|m| m.GetCurrentSession().ok());
                if command == Some(Action::Demo) {
                    key.clear();
                    command = None;
                }
                if let (Some(s), Some(a)) = (&session, command.take()) {
                    if !control(s, a).unwrap_or(false) {
                        let _ = media.try_send(Event::Failed);
                    }
                }
                let snap = session
                    .and_then(|s| snapshot(&s, &mut key, start).ok())
                    .filter(|s| !s.title.is_empty());
                let interval = if snap.as_ref().is_some_and(|s| s.playing) {
                    350
                } else {
                    800
                };
                if snap.is_some() {
                    misses = 0
                } else {
                    misses += 1;
                    if misses.is_multiple_of(10) {
                        manager = None
                    }
                }
                if misses == 3 {
                    key.clear()
                }
                if (snap.is_some() || misses == 3) && media.send(Event::Media(snap)).is_err() {
                    break;
                }
                match rx.recv_timeout(Duration::from_millis(interval)) {
                    Ok(a) => command = Some(a),
                    Err(RecvTimeoutError::Disconnected) => break,
                    _ => (),
                }
            }
        });
        thread::spawn(move || {
            for (id, job) in queue {
                let live = || id == generation.load(Ordering::Relaxed);
                let request = |host: &str, path: &str| {
                    if live() {
                        get(host, path)
                    } else {
                        Err("Cancelado")
                    }
                };
                if !live() {
                    continue;
                }
                let event = match job {
                    Job::Lyrics(song) => Event::Lyrics(id, catalog::search(&song, request)),
                    Job::Translation(lines, lang) => {
                        Event::Translation(id, online::translate(&lines, &lang, request))
                    }
                };
                if live() && tx.send(event).is_err() {
                    break;
                }
            }
        });
        Self {
            events,
            controls,
            gen,
            art_gen,
            covers,
            jobs,
        }
    }
}
