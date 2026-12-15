mod paint;
mod work;
use crate::{
    scene::{self, Action, Canvas, View, LANG},
    score::{parse, Score},
    Clock, DEMO,
};
use paint::Paint;
use std::{path::PathBuf, time::Instant};
use windows::{
    core::{w, Result, HSTRING},
    Win32::{
        Foundation::*,
        System::{LibraryLoader::GetModuleHandleW, SystemInformation::GetLocalTime},
        UI::{HiDpi::*, Shell::*, WindowsAndMessaging::*},
    },
};
pub use work::{cover_bytes, search_song};
use work::{Event, Job, Workers};

#[derive(Default)]
struct Stats {
    since: i64,
    frames: u32,
    label: String,
}
impl Stats {
    unsafe fn display(&mut self, p: &mut Paint, now: i64) {
        use windows::Win32::System::{ProcessStatus::*, Threading::GetCurrentProcess};
        let elapsed = now - self.since;
        if elapsed >= 1000 {
            let mut info = PROCESS_MEMORY_COUNTERS::default();
            let len = std::mem::size_of_val(&info) as u32;
            info.cb = len;
            let ram = if K32GetProcessMemoryInfo(GetCurrentProcess(), &mut info, len).as_bool() {
                format!("{:.1} MiB", info.WorkingSetSize as f64 / 1048576.)
            } else {
                String::from("RAM —")
            };
            self.label = format!(
                "{:.1} FPS   ·   {ram}",
                self.frames as f64 * 1000. / elapsed as f64
            );
            self.since = now;
            self.frames = 0;
        }
        self.frames += 1;
        p.fill((14., 65.), (205., 34.), 10., 0x090616, 0.78);
        p.label(&self.label, (116., 82.), (15., true), 188., 1., true)
    }
}
struct App {
    stats: Option<Stats>,
    workers: Workers,
    clock: Clock,
    score: Score,
    translations: Vec<String>,
    hidden: Vec<String>,
    pending: bool,
    title: String,
    artist: String,
    app: String,
    pixels: Vec<u8>,
    duration: i64,
    message: String,
    demo: bool,
    mini: bool,
    mode: usize,
    offset: i64,
    reduced: bool,
    edge: bool,
    target: usize,
    paint: Option<Paint>,
    last_input: i64,
    dirty: bool,
}
impl App {
    fn new(start: Instant) -> Self {
        Self {
            workers: Workers::new(start),
            stats: None,
            clock: Clock::default(),
            score: Score::default(),
            translations: vec![],
            hidden: vec![],
            pending: false,
            title: "Orbix".into(),
            artist: "Música de Windows".into(),
            app: String::new(),
            pixels: vec![],
            duration: 0,
            message: "Reproduce una canción o arrastra un .lrc".into(),
            demo: false,
            mini: false,
            mode: 0,
            offset: 0,
            reduced: false,
            edge: true,
            target: 0,
            paint: None,
            last_input: 0,
            dirty: true,
        }
    }
    fn reset_lyrics(&mut self) {
        self.workers.cancel();
        self.score = Score::default();
        self.translations.clear();
        self.hidden.clear();
        self.pending = false;
        self.offset = 0;
        self.message.clear();
    }
    fn reset(&mut self) {
        self.reset_lyrics();
        self.workers.reset_cover();
        self.pixels.clear();
        self.paint = None;
        self.clock = Clock::default();
        self.duration = 0;
        self.app.clear();
        self.title = "Orbix".into();
        self.artist = "Música de Windows".into();
        self.message = "Reproduce una canción o arrastra un .lrc".into();
    }
    fn demo(&mut self, now: i64) {
        self.reset();
        self.demo = !self.demo;
        if self.demo {
            self.title = "Slow Motion".into();
            self.artist = "Orbix  ·  Demo visual".into();
            self.duration = 29000;
            self.clock.sync(now, 0, true, 1.);
            self.score = parse(DEMO, self.duration);
            self.message.clear();
        }
    }
    fn update(&mut self, now: i64) {
        while let Ok(event) = self.workers.events.try_recv() {
            match event {
                Event::Media(Some(m)) if !self.demo => {
                    if self.title != m.title || self.artist != m.artist || self.app != m.app {
                        self.reset();
                        self.app = m.app;
                        self.title = m.title;
                        self.artist = m.artist;
                        self.message = "Buscando letras sincronizadas…".into();
                        let song = crate::catalog::Song::new(&self.title, &self.artist, m.duration);
                        let browser = [
                            "chrome", "firefox", "edge", "youtube", "brave", "opera", "vivaldi",
                            "browser",
                        ]
                        .iter()
                        .any(|key| self.app.to_lowercase().contains(key));
                        if browser
                            || song.title != self.title
                            || m.art.as_ref().is_none_or(|v| v.len() < 1000 * 1000 * 4)
                        {
                            self.workers.fetch_cover(song.clone());
                        }
                        self.workers.submit(Job::Lyrics(song));
                        self.dirty = true;
                    }
                    if let Some(pixels) = m.art {
                        self.pixels = pixels;
                        self.paint = None;
                        self.dirty = true
                    }
                    let previous = self.clock.position(m.stamp);
                    self.dirty |= self.clock.playing != m.playing
                        || previous != m.position
                        || self.duration != m.duration;
                    self.duration = m.duration;
                    self.clock.sync(m.stamp, m.position, m.playing, m.rate);
                }
                Event::Media(None) if !self.demo && !self.app.is_empty() => {
                    self.reset();
                    self.dirty = true
                }
                Event::Art(id, pixels) if id == self.workers.cover_id() && !self.demo => {
                    self.pixels = pixels;
                    self.paint = None;
                    self.dirty = true;
                }
                Event::Lyrics(id, r) if id == self.workers.current() => {
                    match r {
                        Ok(s) if !s.score.words.is_empty() => {
                            self.score = s.score;
                            self.message = format!(
                                "{}  ·  {}",
                                s.source,
                                if self.score.estimated {
                                    "Ritmo estimado"
                                } else {
                                    "Tiempos por palabra"
                                }
                            );
                            self.last_input = now
                        }
                        Ok(_) => self.message = "Sin tiempos válidos. Arrastra un .lrc".into(),
                        Err(e) => self.message = e.into(),
                    }
                    self.dirty = true
                }
                Event::Translation(id, r) if id == self.workers.current() => {
                    self.pending = false;
                    match r {
                        Ok(t) => {
                            self.translations = t;
                            self.message.clear()
                        }
                        Err(e) => self.message = e.into(),
                    }
                    self.dirty = true;
                    self.last_input = now
                }
                Event::Failed => {
                    self.message = "El reproductor no admite este control".into();
                    self.last_input = now;
                    self.dirty = true
                }
                _ => (),
            }
        }
        if self.demo && self.clock.position(now) >= self.duration {
            self.clock = Clock::default();
            self.clock.sync(now, 0, true, 1.)
        }
    }
    fn drop_file(&mut self, path: PathBuf, now: i64) {
        let score = (|| {
            if !path.extension()?.eq_ignore_ascii_case("lrc")
                || !path.is_file()
                || path.metadata().ok()?.len() > 512 * 1024
            {
                return None;
            }
            let text = std::fs::read_to_string(&path).ok()?;
            let s = parse(&text, if self.demo { 0 } else { self.duration });
            (!s.words.is_empty()).then_some(s)
        })();
        if let Some(s) = score {
            self.reset_lyrics();
            if self.demo || self.app.is_empty() {
                self.demo = true;
                self.title = path
                    .file_stem()
                    .unwrap_or_default()
                    .to_string_lossy()
                    .into_owned();
                self.artist = "LRC  ·  Vista previa".into();
                self.duration = s.words.last().unwrap().end + 500;
                self.clock = Clock::default();
                self.clock.sync(now, 0, true, 1.)
            }
            self.score = s
        } else {
            self.message = "Se necesita un .lrc UTF-8 válido de hasta 512 KB".into()
        }
        self.dirty = true;
        self.last_input = now
    }
    fn seek(&mut self, pos: i64, now: i64) {
        let playing = self.clock.playing;
        self.clock = Clock::default();
        self.clock.sync(now, pos, playing, 1.)
    }
    unsafe fn action(&mut self, h: HWND, a: Action, now: i64) {
        use Action::*;
        self.last_input = now;
        self.dirty = true;
        match a {
            Mode(i) => self.mode = i,
            Close => {
                let _ = DestroyWindow(h);
            }
            Mini => {
                self.mini = !self.mini;
                self.paint = None;
                place(h, self.mini)
            }
            Demo => {
                self.demo(now);
                if !self.demo {
                    let _ = self.workers.controls.try_send(Demo);
                }
            }
            Stats => {
                self.stats = if self.stats.is_some() {
                    None
                } else {
                    Some(self::Stats {
                        since: now,
                        label: "Midiendo…".into(),
                        frames: 0,
                    })
                }
            }
            Reduce => self.reduced = !self.reduced,
            Edge => self.edge = !self.edge,
            Back | Forward => {
                self.offset =
                    (self.offset + if a == Forward { 100 } else { -100 }).clamp(-10000, 10000);
                self.message = format!("Ajuste de letra  {:+} ms", self.offset)
            }
            Language => {
                self.target = (self.target + 1) % LANG.len();
                if self.pending {
                    self.workers.cancel();
                    self.pending = false
                }
                self.translations.clear();
                self.hidden.clear();
                self.message = format!(
                    "Traducir a {}  ·  Pulsa T",
                    LANG[self.target].to_uppercase()
                )
            }
            Translate if !self.score.words.is_empty() => {
                if !self.translations.is_empty() || !self.hidden.is_empty() {
                    std::mem::swap(&mut self.translations, &mut self.hidden);
                    self.message.clear()
                } else if self.pending {
                    self.pending = false;
                    self.workers.cancel();
                    self.translations.clear();
                    self.hidden.clear();
                    self.message.clear()
                } else if self.demo
                    && self.target == 0
                    && self.title == "Slow Motion"
                    && self.artist == "Orbix  ·  Demo visual"
                {
                    self.translations = scene::DEMO_ES.iter().map(|s| s.to_string()).collect();
                    self.message.clear()
                } else {
                    let prompt=format!("¿Enviar la letra de esta canción a MyMemory para traducirla a {}? El servicio tiene una cuota diaria.",LANG[self.target].to_uppercase());
                    if MessageBoxW(
                        Some(h),
                        &HSTRING::from(prompt),
                        w!("Orbix • Traducción"),
                        MB_YESNO | MB_ICONQUESTION,
                    ) == IDYES
                    {
                        self.workers.submit(Job::Translation(
                            self.score.lines.iter().map(|l| l.text.clone()).collect(),
                            LANG[self.target].into(),
                        ));
                        self.pending = true;
                        self.message = "Traduciendo con MyMemory…".into()
                    }
                }
            }
            Translate => (),
            Toggle if self.demo => {
                let p = self.clock.position(now);
                self.clock.sync(now, p, !self.clock.playing, 1.)
            }
            Seek(t) if self.demo => self.seek((self.duration as f32 * t) as i64, now),
            Next | Prev if self.demo => self.mode = (self.mode + if a == Next { 1 } else { 3 }) % 4,
            _ => {
                let _ = self.workers.controls.try_send(a);
            }
        }
    }
    fn tools(&self, now: i64) -> bool {
        now - self.last_input < 3600 || !self.clock.playing || self.pending
    }
    unsafe fn render(&mut self, h: HWND, now: i64) -> Result<()> {
        let mut rc = RECT::default();
        GetClientRect(h, &mut rc)?;
        let (w, hgt) = (rc.right as u32, rc.bottom as u32);
        if w == 0 || hgt == 0 {
            return Ok(());
        }
        if self.paint.is_none() {
            let scale = if self.mini {
                hgt as f32 / 80.
            } else {
                hgt as f32 / 720.
            };
            self.paint = Some(Paint::new(h, w, hgt, scale, &self.pixels)?);
        }
        let time = GetLocalTime();
        let clock = format!("{:02}:{:02}", time.wHour, time.wMinute);
        let v = View {
            title: &self.title,
            artist: &self.artist,
            message: &self.message,
            time: self.clock.position(now).min(if self.duration > 0 {
                self.duration
            } else {
                i64::MAX
            }),
            duration: self.duration,
            offset: self.offset,
            mode: self.mode,
            playing: self.clock.playing,
            translations: &self.translations,
            clock: &clock,
            tools: self.tools(now),
            reduced: self.reduced,
            mini: self.mini,
            target: self.target,
            demo: self.demo,
            edge: self.edge,
        };
        let p = self.paint.as_mut().unwrap();
        let size = (w as f32 / p.scale, hgt as f32 / p.scale);
        p.rt.BeginDraw();
        scene::draw(p, size, &self.score, &v);
        if !self.mini {
            if let Some(stats) = &mut self.stats {
                stats.display(p, now)
            }
        }
        p.rt.EndDraw(None, None)?;
        self.dirty = false;
        Ok(())
    }
}
fn key(k: usize) -> Option<Action> {
    use Action::*;
    Some(match k {
        49..=52 => Mode(k - 49),
        27 => Close,
        32 => Toggle,
        37 => Prev,
        39 => Next,
        77 => Mini,
        80 => Stats,
        68 => Demo,
        84 => Translate,
        76 => Language,
        82 => Reduce,
        69 => Edge,
        189 | 109 => Back,
        187 | 107 => Forward,
        _ => return None,
    })
}
unsafe fn place(h: HWND, mini: bool) {
    let (w, height) = (GetSystemMetrics(SM_CXSCREEN), GetSystemMetrics(SM_CYSCREEN));
    let k = (GetDpiForWindow(h) as f32 / 96.).max(1.);
    let (width, ht, z) = if mini {
        ((520. * k) as i32, (80. * k) as i32, HWND_TOPMOST)
    } else {
        (w, height, HWND_NOTOPMOST)
    };
    let _ = SetWindowPos(h, Some(z), (w - width) / 2, 0, width, ht, SWP_SHOWWINDOW);
}
unsafe extern "system" fn proc(h: HWND, m: u32, w: WPARAM, l: LPARAM) -> LRESULT {
    match m {
        WM_DESTROY => {
            PostQuitMessage(0);
            LRESULT(0)
        }
        WM_ERASEBKGND => LRESULT(1),
        _ => DefWindowProcW(h, m, w, l),
    }
}
// Scope the Windows timer request to moving full-screen content.
#[derive(Default)]
struct Precision(bool);
impl Precision {
    fn set(&mut self, enabled: bool) {
        use windows::Win32::Media::{timeBeginPeriod, timeEndPeriod};
        if self.0 == enabled {
            return;
        }
        unsafe {
            if enabled {
                self.0 = timeBeginPeriod(1) == 0
            } else {
                timeEndPeriod(1);
                self.0 = false
            }
        }
    }
}
impl Drop for Precision {
    fn drop(&mut self) {
        self.set(false)
    }
}
unsafe fn launch() -> Result<()> {
    let _ = SetProcessDpiAwarenessContext(DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2);
    let instance = HINSTANCE(GetModuleHandleW(None)?.0);
    let class = w!("OrbixNative");
    let wc = WNDCLASSW {
        hInstance: instance,
        lpszClassName: class,
        lpfnWndProc: Some(proc),
        hCursor: LoadCursorW(None, IDC_ARROW)?,
        hIcon: LoadIconW(
            Some(instance),
            windows::core::PCWSTR(std::ptr::without_provenance(1)),
        )
        .unwrap_or_default(),
        ..Default::default()
    };
    if RegisterClassW(&wc) == 0 {
        return Err(windows::core::Error::from_win32());
    }
    let h = CreateWindowExW(
        WINDOW_EX_STYLE(0),
        class,
        w!("Orbix Native"),
        WS_POPUP,
        0,
        0,
        1,
        1,
        None,
        None,
        Some(instance),
        None,
    )?;
    DragAcceptFiles(h, true);
    place(h, false);
    let start = Instant::now();
    let mut app = App::new(start);
    if std::env::args_os().any(|s| s == "--demo") {
        app.demo(0)
    }
    let mut msg = MSG::default();
    let mut precision = Precision::default();
    let mut deadline = 0u64;
    let mut period = 0u64;
    let mut retries = 0;
    loop {
        let now = start.elapsed().as_millis() as i64;
        while PeekMessageW(&mut msg, None, 0, 0, PM_REMOVE).as_bool() {
            match msg.message {
                WM_QUIT => return Ok(()),
                WM_KEYDOWN => {
                    if let Some(a) = key(msg.wParam.0) {
                        if msg.lParam.0 & (1 << 30) == 0
                            || matches!(a, Action::Back | Action::Forward)
                        {
                            app.action(h, a, now)
                        }
                    }
                }
                WM_MOUSEMOVE => {
                    app.dirty |= !app.tools(now);
                    app.last_input = now;
                }
                WM_LBUTTONUP => {
                    if let Some(p) = &app.paint {
                        let x = (msg.lParam.0 as i16) as f32 / p.scale;
                        let y = ((msg.lParam.0 >> 16) as i16) as f32 / p.scale;
                        let mut r = RECT::default();
                        GetClientRect(h, &mut r)?;
                        if app.tools(now) || app.mini {
                            if let Some(a) = scene::hit(
                                (x, y),
                                r.right as f32 / p.scale,
                                r.bottom as f32 / p.scale,
                                app.mini,
                            ) {
                                app.action(h, a, now)
                            }
                        }
                        app.last_input = now;
                        app.dirty = true
                    }
                }
                WM_DROPFILES => {
                    let drop = HDROP(msg.wParam.0 as _);
                    let mut buf = [0u16; 4096];
                    let n = DragQueryFileW(drop, 0, Some(&mut buf)) as usize;
                    DragFinish(drop);
                    if n < buf.len() {
                        app.drop_file(PathBuf::from(String::from_utf16_lossy(&buf[..n])), now)
                    }
                }
                _ => {
                    if matches!(msg.message, WM_DISPLAYCHANGE | WM_DPICHANGED) {
                        app.paint = None;
                        place(h, app.mini);
                        app.dirty = true;
                    }
                    if msg.message == WM_PAINT {
                        app.dirty = true
                    }
                    DispatchMessageW(&msg);
                }
            }
        }
        app.update(now);
        if IsIconic(h).as_bool() {
            precision.set(false);
            let _ = MsgWaitForMultipleObjectsEx(None, 250, QS_ALLINPUT, MWMO_INPUTAVAILABLE);
            continue;
        }
        // Pace against absolute monotonic deadlines, never sleep an entire
        // extra frame after EndDraw. Drop missed slots instead of bursting.
        let us = start.elapsed().as_micros() as u64;
        let interval = if !app.clock.playing {
            1_000_000
        } else if app.mini {
            100_000
        } else if app.reduced {
            33_333
        } else {
            16_667
        };
        precision.set(interval == 16_667);
        if period != interval {
            period = interval;
            deadline = us;
        }
        if us >= deadline || (app.dirty && interval > 33_333) {
            if let Err(e) = app.render(h, (us / 1000) as i64) {
                app.paint = None;
                retries += 1;
                if retries > 3 {
                    return Err(e);
                }
            } else {
                retries = 0
            }
            deadline = crate::next_deadline(deadline, us, interval);
        }
        let remaining = deadline
            .saturating_sub(start.elapsed().as_micros() as u64)
            .div_ceil(1000)
            .min(75) as u32;
        let _ = MsgWaitForMultipleObjectsEx(None, remaining, QS_ALLINPUT, MWMO_INPUTAVAILABLE);
    }
}
pub fn run() {
    unsafe {
        if let Err(e) = launch() {
            let _ = MessageBoxW(
                None,
                &HSTRING::from(format!("No se pudo abrir Orbix. {e}")),
                w!("Orbix Native"),
                MB_ICONERROR,
            );
        }
    }
}
