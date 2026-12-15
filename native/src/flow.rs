//! Build a tiny, low-pass version of the artwork once. Only this layer is
//! displaced. The main image and the text never pass through this buffer.
pub const SIDE: usize = 48;
pub const LEN: usize = SIDE * SIDE * 4;
pub struct Flow {
    soft: Vec<u8>,
    pub frame: Vec<u8>,
    last: i64,
}
impl Flow {
    pub fn new(pixels: &[u8], n: usize) -> Self {
        let mut soft = vec![0u8; LEN];
        for y in 0..SIDE {
            for x in 0..SIDE {
                let mut sum = [0u32; 3];
                for j in 0..8 {
                    for i in 0..8 {
                        let row = ((y * 8 + j) * n) / (SIDE * 8);
                        let col = ((x * 8 + i) * n) / (SIDE * 8);
                        for k in 0..3 {
                            sum[k] += pixels[(row * n + col) * 4 + k] as u32
                        }
                    }
                }
                let p = (y * SIDE + x) * 4;
                for k in 0..3 {
                    soft[p + k] = (sum[k] / 64) as u8
                }
                soft[p + 3] = 255
            }
        }
        for _ in 0..3 {
            let src = soft.clone();
            for y in 1..SIDE - 1 {
                for x in 1..SIDE - 1 {
                    for k in 0..3 {
                        let i = (y * SIDE + x) * 4 + k;
                        soft[i] = ((src[i] as u16 * 4
                            + src[i - 4] as u16
                            + src[i + 4] as u16
                            + src[i - 4 * SIDE] as u16
                            + src[i + 4 * SIDE] as u16)
                            / 8) as u8
                    }
                }
            }
        }
        Self {
            soft,
            frame: vec![255; LEN],
            last: -1,
        }
    }
    pub fn update(&mut self, t: f32) -> bool {
        let step = (t * 30.) as i64;
        if self.last == step {
            return false;
        }
        self.last = step;
        let mut wave = [0.; SIDE];
        for (x, v) in wave.iter_mut().enumerate() {
            *v = (t * 0.85 + x as f32 * 0.151).sin() * 4.7
        }
        for y in 0..SIDE {
            let shift = (y as f32 * 0.157 - t * 0.72).cos() * 5.1;
            for (x, d) in wave.iter().enumerate() {
                let a = (x as f32 + shift).clamp(0., (SIDE - 2) as f32);
                let b = (y as f32 + d).clamp(0., (SIDE - 2) as f32);
                let idx = (b as usize * SIDE + a as usize) * 4;
                for k in 0..3 {
                    let mix = |p: usize| {
                        self.soft[p] as f32 * (1. - a.fract()) + self.soft[p + 4] as f32 * a.fract()
                    };
                    self.frame[(y * SIDE + x) * 4 + k] = (mix(idx + k) * (1. - b.fract())
                        + mix(idx + 4 * SIDE + k) * b.fract())
                        as u8;
                }
            }
        }
        true
    }
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn motion_and_pause() {
        let raw: Vec<_> = (0..LEN).map(|i| i as u8).collect();
        let mut flow = Flow::new(&raw, SIDE);
        assert!(flow.update(0.));
        let first = flow.frame.clone();
        assert!(!flow.update(0.01));
        assert!(flow.update(0.8));
        assert_ne!(flow.frame, first);
        assert_eq!(flow.frame.len(), LEN)
    }
}
