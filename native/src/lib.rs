pub mod online;
pub mod scene;
pub mod score;

pub const DEMO: &str = include_str!("../demo.lrc");

/// The media player may publish its timeline only on play, pause and seek.
/// Never roll back to a repeated anchor on every poll.
#[derive(Default)]
pub struct Clock {
    pub playing: bool,
    at: i64,
    base: i64,
    last: Option<i64>,
    rate: f64,
}
impl Clock {
    pub fn position(&self, now: i64) -> i64 {
        self.base
            + if self.playing {
                ((now - self.at) as f64 * self.rate).round() as i64
            } else {
                0
            }
    }
    pub fn sync(&mut self, now: i64, pos: i64, playing: bool, rate: f64) {
        let predicted = self.position(now);
        let fresh = self.last != Some(pos);
        let delta = pos - predicted;
        self.base =
            if self.last.is_none() || (fresh && (delta.abs() > 350 || !playing || !self.playing)) {
                pos
            } else if fresh {
                predicted + delta / 8
            } else {
                predicted
            };
        self.last = Some(pos);
        self.at = now;
        self.rate = rate;
        self.playing = playing;
    }
}
#[test]
fn sparse_clock_seek_pause_and_speed() {
    let mut c = Clock::default();
    c.sync(0, 500, true, 1.0);
    c.sync(1000, 500, true, 1.0);
    assert_eq!(c.position(1100), 1600);
    c.sync(1100, 30000, false, 1.0);
    assert_eq!(c.position(8000), 30000);
    c.sync(8000, 30000, true, 1.5);
    assert_eq!(c.position(9000), 31500);
    c.sync(9000, 1200, true, 1.0);
    assert_eq!(c.position(9000), 1200);
}
