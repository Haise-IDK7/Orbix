//! Resolution-independent scene. Text coordinates use the left edge and vertical centre.
use crate::score::Score;
use std::f32::consts::TAU;
pub type Point = (f32, f32);
pub trait Canvas {
    fn fill(&mut self, p: Point, size: Point, r: f32, color: u32, alpha: f32);
    fn stroke(&mut self, a: Point, b: Point, width: f32, alpha: f32);
    fn glow(&mut self, p: Point, r: f32, index: usize, opacity: f32);
    fn flow(&mut self, _w: f32, _h: f32, _t: f32, _alpha: f32) -> bool {
        false
    }
    fn art(&mut self, p: Point, size: f32, alpha: f32) -> bool;
    fn measure(&mut self, text: &str, size: f32, bold: bool) -> f32;
    fn text(&mut self, text: &str, p: Point, size: f32, bold: bool, alpha: f32, reveal: f32);
    fn label(
        &mut self,
        text: &str,
        p: Point,
        style: (f32, bool),
        width: f32,
        alpha: f32,
        center: bool,
    ) {
        let (size, bold) = style;
        let w = self.measure(text, size, bold).max(1.);
        let k = (width / w).min(1.);
        self.text(
            text,
            (p.0 - if center { w * k * 0.5 } else { 0. }, p.1),
            size * k,
            bold,
            alpha,
            1.,
        )
    }
    fn dot(&mut self, (x, y): Point, r: f32, a: f32) {
        self.fill((x - r, y - r), (r * 2., r * 2.), r, WHITE, a)
    }
}
const WHITE: u32 = 0xffffff;
pub const MODES: [&str; 4] = ["Karaoke", "Enfoque", "Constelación", "Impulso"];
pub const LANG: [&str; 6] = ["es", "en", "pt", "fr", "it", "de"];
pub const DEMO_ES: [&str; 8] = [
    "Luces en el agua",
    "Sigue el sonido",
    "Nos movemos a cámara lenta",
    "Dando vueltas sin parar",
    "La ciudad respira",
    "Bajo un cielo violeta",
    "Aférrate a este instante",
    "Antes de que se escape",
];
#[derive(Default)]
pub struct View<'a> {
    pub title: &'a str,
    pub artist: &'a str,
    pub message: &'a str,
    pub time: i64,
    pub duration: i64,
    pub offset: i64,
    pub mode: usize,
    pub playing: bool,
    pub translations: &'a [String],
    pub clock: &'a str,
    pub tools: bool,
    pub reduced: bool,
    pub mini: bool,
    pub target: usize,
    pub demo: bool,
    pub edge: bool,
}
#[derive(Debug, Clone, Copy, PartialEq)]
pub enum Action {
    Mode(usize),
    Toggle,
    Next,
    Prev,
    Seek(f32),
    Mini,
    Close,
    Translate,
    Language,
    Reduce,
    Demo,
    Edge,
    Back,
    Forward,
    Stats,
}
pub fn hit((x, y): Point, w: f32, h: f32, mini: bool) -> Option<Action> {
    use Action::*;
    if mini {
        return Some(if x > w - 44. {
            Close
        } else if x > w - 100. {
            Toggle
        } else {
            Mini
        });
    }
    if y < 75. {
        if x > w - 62. {
            return Some(Close);
        }
        if x > w - 136. {
            return Some(Mini);
        }
        if x < 155. {
            return Some(Demo);
        }
    }
    if y >= h - 90. && y < h - 58. && x >= w * 0.08 && x <= w * 0.92 {
        return Some(Seek(((x / w - 0.08) / 0.84).clamp(0., 1.)));
    }
    if y >= h - 58. {
        return [
            Prev, Toggle, Next, Translate, Language, Back, Forward, Reduce, Edge,
        ]
        .get((x * 9. / w) as usize)
        .copied();
    }
    if (h - 158. ..h - 101.).contains(&y) {
        for i in 0..4 {
            if (x - mode_x(w, i)).abs() < (w * 0.115).min(82.) {
                return Some(Mode(i));
            }
        }
    }
    None
}
fn mode_x(w: f32, i: usize) -> f32 {
    w * 0.5 + (i as f32 - 1.5) * (w * 0.23).min(164.)
}
fn unit(v: f32) -> f32 {
    v.clamp(0., 1.)
}
fn ease(v: f32) -> f32 {
    let a = unit(v);
    a * a * (3. - 2. * a)
}
fn point(d: f32, w: f32, h: f32) -> Point {
    let p = d.rem_euclid(2. * (w + h));
    if p < w {
        (p, 2.)
    } else if p < w + h {
        (w - 2., p - w)
    } else if p < 2. * w + h {
        (2. * w + h - p, h - 2.)
    } else {
        (2., 2. * w + 2. * h - p)
    }
}
fn environment(c: &mut impl Canvas, w: f32, h: f32, t: f32, edge: bool, mode: usize) {
    let m = w.max(h);
    c.fill((0., 0.), (w, h), 0., 0x0c0b19, 1.);
    if mode != 0 {
        let side = m * (1.045 + 0.023 * (t * 0.31).sin());
        c.art(
            (
                (w - side) * 0.5 + 0.01 * m * (t * 0.21).sin(),
                (h - side) * 0.5,
            ),
            side,
            0.96,
        );
    }
    let fluid = c.flow(
        w,
        h,
        t,
        if mode == 0 {
            0.87
        } else {
            0.18 + 0.11 * (t * 0.68).sin()
        },
    );
    for (i, (x, y)) in [(0.18, 0.08), (0.91, 0.42), (0.3, 1.0)].iter().enumerate() {
        let u = t * 0.25 + i as f32 * 2.;
        c.glow(
            ((x + u.cos() * 0.18) * w, (y + u.sin() * 0.21) * h),
            m * 0.77,
            i,
            if fluid {
                if mode == 0 {
                    0.36
                } else {
                    0.18
                }
            } else if mode == 0 {
                0.92
            } else {
                0.62
            },
        );
    }
    c.fill((0., 0.), (w, h), 0., 0x080618, 0.32);
    if mode != 0 {
        for i in 0..55 {
            let angle = i as f32 * 2.39996;
            let p = ((i as f32 * 73.21).sin().abs() * 28.24 + t * 0.10).fract();
            let ray = |r: f32| (w * (0.5 + angle.cos() * r), h * (0.52 + angle.sin() * r));
            c.stroke(
                ray(p * 0.70),
                ray(p * 0.70 + 0.024 * p * p),
                1.9 * p,
                (p * std::f32::consts::PI).sin() * 0.45,
            )
        }
    }
    if edge {
        let len = 2. * (w + h);
        for i in 0..2 {
            let d = len * (t * 0.069 + i as f32 * 0.5);
            let wide = 1. + 0.24 * (t * 2.).sin();
            for j in -16..16 {
                let a = 1. - (j as f32 / 16.).abs();
                let pos = d + j as f32 * 25. * wide;
                let from = point(pos, w, h);
                let to = point(pos + 25. * wide, w, h);
                for (width, opacity) in [(30., 0.035), (12., 0.09), (3.5, 0.94)] {
                    c.stroke(from, to, width * a * wide, opacity * a)
                }
            }
            c.glow(point(d, w, h), 135. * wide, 3, 0.32);
        }
    }
}
fn sleeve(c: &mut impl Canvas, x: f32, y: f32, s: f32) {
    c.fill((x - 8., y + 15.), (s + 16., s), s * 0.06, 0x090619, 0.24);
    if c.art((x, y), s, 1.) {
        return;
    }
    c.fill((x, y), (s, s), s * 0.055, 0x130e2c, 1.);
    // Procedural art for the built-in track, no remote assets.
    for i in 0..76 {
        let u = i as f32 / 76.;
        let a = (1. - u) * 0.92;
        let px = x + s * (0.42 + 0.16 * u);
        let py = y + s * (0.51 - 0.08 * u);
        let r = s * (0.39 - 0.22 * u);
        c.fill(
            (px - r, py - r),
            (2. * r, 2. * r),
            r,
            if i < 34 {
                0x6335fc
            } else if i < 60 {
                0xff5375
            } else {
                0xffb466
            },
            0.045 + 0.04 * a,
        )
    }
    let r = s * 0.28;
    c.fill(
        (x + s * 0.31, y + s * 0.26),
        (r * 2., r * 2.),
        r,
        0x140e32,
        1.,
    );
    c.label(
        "O R B I X",
        (x + s * 0.5, y + s * 0.89),
        (s * 0.034, true),
        s,
        0.78,
        true,
    )
}
pub fn draw(c: &mut impl Canvas, (w, h): Point, s: &Score, v: &View) {
    let time = v.time + v.offset;
    let t = if v.reduced { 0. } else { v.time as f32 * 0.001 };
    let idx = s.line(time);
    let active = s.recent(time, 400);
    if v.mini {
        c.fill((0., 0.), (w, h), 0., 0x0c0a16, 1.);
        c.glow((50., 0.), 280., 0, 0.62);
        sleeve(c, 9., 9., h - 18.);
        c.label(
            v.title,
            (h + 6., h * 0.30),
            (14., true),
            w - h - 118.,
            0.68,
            false,
        );
        c.label(
            idx.map_or(v.artist, |i| &s.lines[i].text),
            (h + 6., h * 0.64),
            (21., true),
            w - h - 118.,
            1.,
            false,
        );
        c.label(
            if v.playing { "Ⅱ" } else { "▶" },
            (w - 70., h * 0.5),
            (19., true),
            40.,
            1.,
            true,
        );
        c.label("×", (w - 22., h * 0.5), (25., false), 30., 0.8, true);
        return;
    }
    environment(c, w, h, t, v.edge, v.mode);
    let mid = h * 0.465;
    let portrait = w < h * 1.14;
    let translation = idx.and_then(|i| v.translations.get(i));
    if v.mode == 0 || s.words.is_empty() {
        let size = if portrait {
            (h * 0.19).min(w * 0.45)
        } else {
            (w * 0.297).min(h * 0.49)
        };
        let x = if portrait { w * 0.5 } else { w * 0.235 };
        let y = if portrait { h * 0.207 } else { mid - 31. };
        sleeve(c, x - size * 0.5, y - size * 0.5, size);
        c.label(
            v.title,
            (x, y + size * 0.5 + 29.),
            (26., true),
            size * 1.18,
            1.,
            true,
        );
        c.label(
            v.artist,
            (x, y + size * 0.5 + 57.),
            (19., false),
            size * 1.2,
            0.71,
            true,
        );
        let left = if portrait { w * 0.085 } else { w * 0.467 };
        let width = w * 0.93 - left;
        let baseline = if portrait { h * 0.57 } else { mid };
        if s.lines.is_empty() {
            c.label(v.message, (left, baseline), (28., true), width, 0.9, false);
            c.label(
                "Pulsa D para probar las animaciones",
                (left, baseline + 45.),
                (18., false),
                width,
                0.62,
                false,
            )
        } else {
            karaoke(c, s, v, (left, baseline), width, h, idx.unwrap_or(0));
        }
    } else {
        let x = w * 0.5;
        if v.mode == 2 {
            stars(c, s, v, w, h, active)
        } else {
            focus(c, s, v, w, h, active)
        }
        if let Some(tr) = translation {
            c.label(
                tr,
                (x, h * if v.tools { 0.748 } else { 0.805 }),
                (25., false),
                w * 0.83,
                0.88,
                true,
            )
        }
        if !v.tools {
            c.label(v.title, (x, h - 48.), (19., true), w * 0.78, 0.74, true)
        }
    }
    if v.mode != 0 || v.tools {
        c.label(
            v.clock,
            (w * 0.5, if v.tools { 39. } else { 64. }),
            (if v.tools { 28. } else { 56. }, true),
            w * 0.24,
            0.8,
            true,
        )
    }
    if v.tools {
        c.label(
            if v.demo {
                "Volver a Windows"
            } else {
                "Orbix  /  Demo"
            },
            (80., 39.),
            (16., true),
            136.,
            0.94,
            true,
        );
        c.label("Mini", (w - 96., 39.), (17., true), 70., 0.95, true);
        c.label("×", (w - 32., 38.), (29., false), 42., 0.89, true);
        let status = if !v.message.is_empty() && !s.words.is_empty() {
            v.message
        } else if v.demo {
            "Demo visual  ·  Sin audio"
        } else if s.estimated {
            "Ritmo estimado"
        } else if !s.words.is_empty() {
            "Tiempos por palabra"
        } else {
            ""
        };
        c.label(
            status,
            (w * 0.5, h - 96.),
            (14., false),
            w * 0.8,
            0.82,
            true,
        );
        for (i, mode) in MODES.iter().enumerate() {
            let cx = mode_x(w, i);
            let width = (w * 0.22).min(155.);
            let cy = h - 131.;
            c.fill(
                (cx - width * 0.5, cy - 19.),
                (width, 38.),
                19.,
                WHITE,
                if i == v.mode { 0.24 } else { 0.055 },
            );
            c.label(
                mode,
                (cx, cy),
                (17., true),
                width - 12.,
                if i == v.mode { 1. } else { 0.78 },
                true,
            )
        }
        let cy = h - 74.;
        let progress = unit(v.time as f32 / v.duration.max(1) as f32);
        c.fill((w * 0.08, cy), (w * 0.84, 4.), 2., WHITE, 0.27);
        c.fill((w * 0.08, cy), (w * 0.84 * progress, 4.), 2., WHITE, 0.96);
        c.dot((w * (0.08 + 0.84 * progress), cy + 2.), 5., 1.);
        let fmt = |ms: i64| format!("{}:{:02}", ms / 60000, ms / 1000 % 60);
        for (at, m) in [(0.04, v.time), (0.96, v.duration)] {
            c.label(&fmt(m), (w * at, cy), (14., false), w * 0.069, 0.8, true)
        }
        for (i, txt) in [
            if v.demo { "Modo anterior" } else { "Anterior" },
            if v.playing { "Pausa" } else { "Reproducir" },
            if v.demo {
                "Modo siguiente"
            } else {
                "Siguiente"
            },
            if v.translations.is_empty() {
                "Traducir"
            } else {
                "Ocultar"
            },
            LANG[v.target],
            "− 100 ms",
            "+ 100 ms",
            if v.reduced { "Animar" } else { "Reducir" },
            "Borde",
        ]
        .iter()
        .enumerate()
        {
            c.label(
                txt,
                (w * (i as f32 + 0.5) / 9., h - 31.),
                (16., true),
                w / 10.,
                0.92,
                true,
            )
        }
    }
}
fn karaoke(
    c: &mut impl Canvas,
    s: &Score,
    v: &View,
    (x, y): Point,
    width: f32,
    h: f32,
    index: usize,
) {
    let time = v.time + v.offset;
    let portrait = x < width * 0.3;
    let spacing = (h * if portrait { 0.112 } else { 0.143 }).min(117.);
    let size = (width * 0.082).min(spacing * 0.51);
    let delta = time - s.lines[index].start;
    let p = if index == 0 || v.reduced {
        1.
    } else {
        ease(delta as f32 / 390.)
    };
    for i in index.saturating_sub(2)..(index + 3).min(s.lines.len()) {
        let line = &s.lines[i];
        let d = i as f32 - index as f32 + 1. - p;
        let cy = y + spacing * d;
        let fade = unit((cy - if portrait { h * 0.435 } else { 72. }) / 40.)
            * unit(((if v.tools { h - 161. } else { h - 12. }) - cy - spacing * 0.50) / 45.);
        if fade <= 0. {
            continue;
        }
        let emphasis = unit(1. - d.abs());
        let alpha = if time < line.start && i == 0 {
            0.38
        } else {
            (0.48 + 0.52 * emphasis - 0.15 * d.abs()) * fade
        };
        let tokens = &s.words[line.first..line.first + line.count];
        let gap = size * 0.245;
        let total = tokens
            .iter()
            .map(|word| c.measure(&word.text, size, true) + gap)
            .sum::<f32>()
            - gap;
        let k = (0.85 + 0.15 * emphasis) * (width / total.max(1.)).min(1.);
        let mut pos = x;
        for word in tokens {
            let span = (word.end - word.start).max(1) as f32;
            let f = unit((time - word.start) as f32 / span);
            let lift = if v.reduced {
                0.
            } else {
                (f * std::f32::consts::PI).sin() * size * 0.056
            };
            let at = (pos, cy - lift);
            if i == index && time >= line.start {
                c.text(&word.text, at, size * k, true, alpha * 0.42, 1.);
                if f > 0. {
                    c.text(&word.text, at, size * k, true, alpha, f)
                }
            } else {
                c.text(&word.text, at, size * k, true, alpha, 1.)
            }
            pos += (c.measure(&word.text, size, true) + gap) * k;
        }
        if let Some(tr) = v.translations.get(i) {
            c.label(
                tr,
                (x, cy + spacing * 0.38),
                (size * 0.48, false),
                width,
                alpha * 0.84,
                false,
            )
        }
    }
}
fn focus(c: &mut impl Canvas, s: &Score, v: &View, w: f32, h: f32, active: Option<usize>) {
    let Some(i) = active else { return };
    let word = &s.words[i];
    let opacity = 1. - ease((v.time + v.offset - word.end - 190) as f32 / 210.);
    let time = v.time + v.offset;
    let t =
        unit((time - word.start) as f32 / ((word.end - word.start) as f32 * 0.52).clamp(65., 265.));
    let e = if v.reduced { 1. } else { 1. - (1. - t).powi(3) };
    let rush = v.mode == 3;
    let base = (h * 0.165).min(w * 0.21);
    for j in (0..=3.min(i - word.run)).rev() {
        let txt = &s.words[i - j].text;
        let depth = j as f32 + e - 1.;
        let shrink = 0.60f32.powf(depth.max(0.));
        let enter = 1. - e;
        let scale = if j == 0 {
            if rush {
                1. + enter * 0.25
            } else {
                1. - enter * 0.55
            }
        } else {
            shrink
        };
        let x = w
            * (0.5
                + if rush {
                    0.12 * ((i - j) as f32 * 1.95).cos() * depth.max(0.)
                        + 0.2 * enter * if j == 0 { (i as f32 * 1.95).sin() } else { 0. }
                } else {
                    0.
                });
        let y = h * (0.526 - 0.162 * depth / (1. + depth.max(0.) * 0.30));
        let size = base * scale;
        let a = if j == 0 {
            0.05 + 0.95 * e
        } else {
            unit(1. - depth * 0.335)
        };
        if j == 0 {
            c.glow((x, y), size * 1.6, 3, 0.13 * opacity);
            if !v.reduced {
                for n in 1..=6 {
                    let f = n as f32 / 6.;
                    c.label(
                        txt,
                        (x, y + f * enter * size * 0.46),
                        (size * (1. + f * (0.032 + 0.29 * enter)), true),
                        w * 0.82,
                        (0.049 + 0.035 * enter) * opacity,
                        true,
                    )
                }
            }
        }
        c.label(
            txt,
            (x, y),
            (size, true),
            (x.min(w - x) * 1.8).min(w * 0.82),
            a * opacity,
            true,
        )
    }
}
const STARS: [Point; 12] = [
    (0.16, 0.42),
    (0.34, 0.28),
    (0.48, 0.51),
    (0.68, 0.31),
    (0.84, 0.56),
    (0.61, 0.64),
    (0.39, 0.66),
    (0.2, 0.59),
    (0.44, 0.395),
    (0.56, 0.24),
    (0.79, 0.38),
    (0.65, 0.48),
];
fn stars(c: &mut impl Canvas, s: &Score, v: &View, w: f32, h: f32, active: Option<usize>) {
    let Some(i) = active else { return };
    let current = &s.words[i];
    let opacity = 1. - ease((v.time + v.offset - current.end - 190) as f32 / 210.);
    let time = v.time + v.offset;
    let e = if v.reduced {
        1.
    } else {
        ease(
            (time - current.start) as f32
                / ((current.end - current.start) as f32 * 0.45).clamp(75., 235.),
        )
    };
    let phase = if v.reduced { 0. } else { time as f32 / 2300. };
    let at = |j: usize| {
        let (x, y) = STARS[j % STARS.len()];
        let a = phase + j as f32 * 1.8;
        ((x + 0.013 * a.cos()) * w, (y + 0.015 * a.sin()) * h)
    };
    let start = current.run.max(i.saturating_sub(10));
    for (j, word) in s.words.iter().enumerate().take(i + 1).skip(start) {
        let (x, y) = at(j);
        let fade = opacity * unit(1. - (i - j) as f32 / 12.);
        let f = if j == i { e } else { 1. };
        if j > start {
            let (ax, ay) = at(j - 1);
            let end = (ax + f * (x - ax), ay + f * (y - ay));
            c.stroke((ax, ay), end, 5., 0.079 * fade);
            c.stroke((ax, ay), end, 1.55, 0.86 * fade)
        }
        c.dot((x, y), 3.6, fade);
        if j == i {
            let r = 12. + 19. * e;
            c.glow((x, y), r * 2.1, 3, 0.45 * opacity);
            for n in 0..32 {
                let pt = |k: i32| {
                    let q = TAU * k as f32 / 32.;
                    (x + q.cos() * r, y + q.sin() * r)
                };
                c.stroke(pt(n), pt(n + 1), 1.4, 0.89 * (1. - e * 0.56) * opacity)
            }
            c.stroke((x - r - 6., y), (x + r + 6., y), 1., 0.92 * opacity);
            c.stroke((x, y - r - 6.), (x, y + r + 6.), 1., 0.92 * opacity);
        }
        let scale = if j == i {
            e
        } else if j + 1 == i {
            1. - e
        } else {
            0.
        };
        let size = (h * 0.027).min(w * 0.032) * (1. + scale * 1.38);
        c.label(
            &word.text,
            (x, y + size * 0.85),
            (size, true),
            w * (0.15 + 0.11 * scale),
            fade,
            true,
        )
    }
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn controls() {
        assert!(
            matches!(hit((640.,646.),1280.,720.,false),Some(Action::Seek(t)) if (t-0.5).abs()<1e-6)
        );
        for i in 0..4 {
            assert_eq!(
                hit((mode_x(1280., i), 589.), 1280., 720., false),
                Some(Action::Mode(i))
            )
        }
    }
}
