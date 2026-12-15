use orbix_native::{
    scene::{self, Canvas, Point, View},
    score::parse,
    DEMO,
};

#[derive(Default)]
struct Probe {
    lit: Vec<(String, f32)>,
    edges: Vec<(Point, Point)>,
    labels: Vec<(String, Point)>,
}
impl Canvas for Probe {
    fn fill(&mut self, _: Point, _: Point, _: f32, _: u32, _: f32) {}
    fn stroke(&mut self, p: Point, q: Point, _: f32, _: f32) {
        self.edges.push((p, q))
    }
    fn glow(&mut self, _: Point, _: f32, _: usize, _: f32) {}
    fn art(&mut self, _: Point, _: f32, _: f32) -> bool {
        true
    }
    fn measure(&mut self, text: &str, size: f32, _: bool) -> f32 {
        text.chars().count() as f32 * size * 0.55
    }
    fn text(&mut self, t: &str, p: Point, size: f32, _: bool, a: f32, f: f32) {
        assert!(size >= 0. && size.is_finite() && p.0.is_finite() && p.1.is_finite());
        assert!((0.0..=1.0).contains(&a) && (0.0..=1.0).contains(&f));
        if f < 1. {
            self.lit.push((t.into(), f))
        }
        self.labels.push((t.into(), p));
    }
}
fn frame(mode: usize, time: i64) -> Probe {
    let score = parse(DEMO, 29000);
    let mut p = Probe::default();
    scene::draw(
        &mut p,
        (1280., 720.),
        &score,
        &View {
            mode,
            time,
            ..Default::default()
        },
    );
    p
}
#[test]
fn wipe_follows_word_boundaries_even_after_seeking() {
    let a = frame(0, 8250);
    let b = frame(0, 8610);
    assert_eq!(a.lit.len(), 1);
    assert_eq!(a.lit[0].0, "slow");
    assert!(b.lit[0].1 > a.lit[0].1);
    assert_eq!(frame(0, 1610).lit[0].0, "water")
}
#[test]
fn motion_changes_and_respects_breaks() {
    for mode in [1, 2, 3] {
        let a = frame(mode, 7970);
        let b = frame(mode, 8200);
        assert_ne!(a.labels, b.labels);
        assert!(frame(mode, 10100).labels.iter().any(|(t, _)| t == "motion"));
        assert!(!a.labels.iter().any(|(t, _)| t == "motion"));
    }
    assert_ne!(frame(2, 7970).edges, frame(2, 8200).edges)
}
#[test]
fn full_demo_in_both_orientations() {
    let score = parse(DEMO, 29000);
    let translations: Vec<_> = scene::DEMO_ES.iter().map(|s| s.to_string()).collect();
    for mode in 0..4 {
        for size in [(1280., 720.), (405., 720.)] {
            for time in (0..29000).step_by(33) {
                let mut p = Probe::default();
                let v = View {
                    mode,
                    time,
                    tools: true,
                    edge: true,
                    translations: &translations,
                    ..Default::default()
                };
                scene::draw(&mut p, size, &score, &v);
                for (text, (_, y)) in p.labels {
                    if translations.contains(&text) {
                        assert!(y < 565., "{text} at {time}ms crosses controls")
                    }
                }
            }
        }
    }
}
