//! Keep all Direct2D resources on the window thread. A device loss drops this
//! entire cache, including the cover, and the next frame recreates it.
use crate::scene::{Canvas, Point};
use std::collections::HashMap;
use windows::{
    core::{w, Result},
    Win32::{
        Foundation::HWND,
        Graphics::{
            Direct2D::{Common::*, *},
            DirectWrite::*,
            Dxgi::Common::DXGI_FORMAT_B8G8R8A8_UNORM,
        },
    },
};
use windows_numerics::{Matrix3x2, Vector2};

fn vec2((x, y): Point) -> Vector2 {
    Vector2 { X: x, Y: y }
}
fn rect((left, top): Point, (w, h): Point) -> D2D_RECT_F {
    D2D_RECT_F {
        left,
        top,
        right: left + w,
        bottom: top + h,
    }
}
fn rgba(rgb: u32, a: f32) -> D2D1_COLOR_F {
    D2D1_COLOR_F {
        r: (rgb >> 16) as f32 / 255.,
        g: ((rgb >> 8) & 255) as f32 / 255.,
        b: (rgb & 255) as f32 / 255.,
        a,
    }
}
fn matrix(s: f32, x: f32, y: f32) -> Matrix3x2 {
    Matrix3x2 {
        M11: s,
        M22: s,
        M31: x,
        M32: y,
        ..Default::default()
    }
}

type Cache = HashMap<String, (IDWriteTextLayout, f32, f32)>;
pub struct Paint {
    pub rt: ID2D1HwndRenderTarget,
    solid: ID2D1SolidColorBrush,
    gradients: Vec<ID2D1RadialGradientBrush>,
    cover: Option<ID2D1Bitmap>,
    fluid: Option<(ID2D1Bitmap, crate::flow::Flow)>,
    dw: IDWriteFactory,
    fonts: [IDWriteTextFormat; 2],
    cache: [Cache; 2],
    pub scale: f32,
}
impl Paint {
    pub unsafe fn new(
        hwnd: HWND,
        width: u32,
        height: u32,
        scale: f32,
        pixels: &[u8],
    ) -> Result<Self> {
        let factory: ID2D1Factory = D2D1CreateFactory(D2D1_FACTORY_TYPE_SINGLE_THREADED, None)?;
        let rt = factory.CreateHwndRenderTarget(
            &D2D1_RENDER_TARGET_PROPERTIES {
                dpiX: 96.,
                dpiY: 96.,
                ..Default::default()
            },
            &D2D1_HWND_RENDER_TARGET_PROPERTIES {
                hwnd,
                pixelSize: D2D_SIZE_U { width, height },
                presentOptions: D2D1_PRESENT_OPTIONS_IMMEDIATELY,
            },
        )?;
        rt.SetTextAntialiasMode(D2D1_TEXT_ANTIALIAS_MODE_GRAYSCALE);
        let solid = rt.CreateSolidColorBrush(&rgba(0xffffff, 1.), None)?;
        let dw: IDWriteFactory = DWriteCreateFactory(DWRITE_FACTORY_TYPE_SHARED)?;
        let font = |weight| -> Result<IDWriteTextFormat> {
            let f = dw.CreateTextFormat(
                w!("Segoe UI"),
                None,
                weight,
                DWRITE_FONT_STYLE_NORMAL,
                DWRITE_FONT_STRETCH_NORMAL,
                64.,
                w!("es-CO"),
            )?;
            f.SetWordWrapping(DWRITE_WORD_WRAPPING_NO_WRAP)?;
            Ok(f)
        };
        let fonts = [
            font(DWRITE_FONT_WEIGHT_MEDIUM)?,
            font(DWRITE_FONT_WEIGHT_BOLD)?,
        ];
        let mut colors = [0x793be5, 0xce3558, 0x1d5ecb, 0xffffff];
        let mut cover = None;
        let mut fluid = None;
        let n = (pixels.len() / 4).isqrt();
        if n > 0 && n * n * 4 == pixels.len() {
            let props = D2D1_BITMAP_PROPERTIES {
                pixelFormat: D2D1_PIXEL_FORMAT {
                    format: DXGI_FORMAT_B8G8R8A8_UNORM,
                    alphaMode: D2D1_ALPHA_MODE_PREMULTIPLIED,
                },
                dpiX: 96.,
                dpiY: 96.,
            };
            cover = rt
                .CreateBitmap(
                    D2D_SIZE_U {
                        width: n as u32,
                        height: n as u32,
                    },
                    Some(pixels.as_ptr().cast()),
                    4 * n as u32,
                    &props,
                )
                .ok();
            use crate::flow::{Flow, SIDE};
            if let Ok(bmp) = rt.CreateBitmap(
                D2D_SIZE_U {
                    width: SIDE as u32,
                    height: SIDE as u32,
                },
                None,
                0,
                &props,
            ) {
                fluid = Some((bmp, Flow::new(pixels, n)));
            }
            // Pick chromatic pixels from three areas of the cover once, on upload.
            for (i, region) in pixels.chunks(4 * n * n.div_ceil(3)).enumerate() {
                let mut best = 0;
                for p in region.as_chunks::<4>().0.iter().step_by(83) {
                    let rgb = &p[0..3];
                    let hi = *rgb.iter().max().unwrap() as u32;
                    let lo = *rgb.iter().min().unwrap() as u32;
                    let weight = (hi - lo) * 3 + hi;
                    if weight > best && hi > 38 {
                        colors[i] = u32::from_le_bytes([p[0], p[1], p[2], 0]);
                        best = weight
                    }
                }
            }
        }
        let mut gradients = Vec::new();
        for rgb in colors {
            let stops = rt.CreateGradientStopCollection(
                &[
                    D2D1_GRADIENT_STOP {
                        position: 0.,
                        color: rgba(rgb, 1.),
                    },
                    D2D1_GRADIENT_STOP {
                        position: 1.,
                        color: rgba(rgb, 0.),
                    },
                ],
                D2D1_GAMMA_2_2,
                D2D1_EXTEND_MODE_CLAMP,
            )?;
            gradients.push(rt.CreateRadialGradientBrush(
                &D2D1_RADIAL_GRADIENT_BRUSH_PROPERTIES {
                    radiusX: 1.,
                    radiusY: 1.,
                    ..Default::default()
                },
                None,
                &stops,
            )?)
        }
        rt.SetTransform(&matrix(scale, 0., 0.));
        Ok(Self {
            rt,
            solid,
            gradients,
            cover,
            fluid,
            dw,
            fonts,
            cache: Default::default(),
            scale,
        })
    }
    fn layout(&mut self, t: &str, bold: bool) -> Option<&(IDWriteTextLayout, f32, f32)> {
        let index = bold as usize;
        let cache = &mut self.cache[index];
        if !cache.contains_key(t) {
            let units = t.encode_utf16().collect::<Vec<_>>();
            let mut m = DWRITE_TEXT_METRICS::default();
            let layout = unsafe {
                let l = self
                    .dw
                    .CreateTextLayout(&units, &self.fonts[index], 120000., 200.)
                    .ok()?;
                l.GetMetrics(&mut m).ok()?;
                l
            };
            if cache.len() >= 384 {
                cache.clear()
            }
            cache.insert(t.into(), (layout, m.width, m.height));
        }
        cache.get(t)
    }
}
impl Canvas for Paint {
    fn fill(&mut self, p: Point, size: Point, r: f32, color: u32, a: f32) {
        unsafe {
            self.solid.SetColor(&rgba(color, a));
            self.rt.FillRoundedRectangle(
                &D2D1_ROUNDED_RECT {
                    rect: rect(p, size),
                    radiusX: r,
                    radiusY: r,
                },
                &self.solid,
            )
        }
    }
    fn stroke(&mut self, a: Point, b: Point, width: f32, alpha: f32) {
        if width <= 0. || alpha <= 0. {
            return;
        }
        unsafe {
            self.solid.SetColor(&rgba(0xffffff, alpha));
            self.rt.DrawLine(vec2(a), vec2(b), &self.solid, width, None)
        }
    }
    fn glow(&mut self, p: Point, r: f32, i: usize, a: f32) {
        let g = &self.gradients[i];
        unsafe {
            g.SetCenter(vec2(p));
            g.SetRadiusX(r);
            g.SetRadiusY(r);
            g.SetOpacity(a);
            self.rt.FillEllipse(
                &D2D1_ELLIPSE {
                    point: vec2(p),
                    radiusX: r,
                    radiusY: r,
                },
                g,
            )
        }
    }
    fn flow(&mut self, w: f32, h: f32, t: f32, alpha: f32) -> bool {
        let Some((bmp, flow)) = &mut self.fluid else {
            return false;
        };
        unsafe {
            if flow.update(t)
                && bmp
                    .CopyFromMemory(
                        None,
                        flow.frame.as_ptr().cast(),
                        (4 * crate::flow::SIDE) as u32,
                    )
                    .is_err()
            {
                return false;
            }
            self.rt.DrawBitmap(
                &*bmp,
                Some(&rect((0., 0.), (w, h))),
                alpha,
                D2D1_BITMAP_INTERPOLATION_MODE_LINEAR,
                None,
            );
        }
        true
    }
    fn art(&mut self, p: Point, size: f32, alpha: f32) -> bool {
        if let Some(art) = &self.cover {
            unsafe {
                self.rt.DrawBitmap(
                    art,
                    Some(&rect(p, (size, size))),
                    alpha,
                    D2D1_BITMAP_INTERPOLATION_MODE_LINEAR,
                    None,
                )
            }
            true
        } else {
            false
        }
    }
    fn measure(&mut self, text: &str, size: f32, bold: bool) -> f32 {
        self.layout(text, bold).map_or(0., |l| l.1 * size / 64.)
    }
    fn text(&mut self, t: &str, (x, y): Point, size: f32, bold: bool, a: f32, f: f32) {
        if t.is_empty() || a <= 0. || f <= 0. {
            return;
        }
        let Some((layout, width, height)) = self.layout(t, bold).cloned() else {
            return;
        };
        let s = size / 64.;
        let k = self.scale;
        unsafe {
            self.solid.SetColor(&rgba(0xffffff, a));
            if f < 1. {
                self.rt.PushAxisAlignedClip(
                    &rect((x - 2., y - size), (width * s * f + 2., 2. * size)),
                    D2D1_ANTIALIAS_MODE_ALIASED,
                )
            }
            self.rt
                .SetTransform(&matrix(k * s, x * k, (y - height * s * 0.5) * k));
            self.rt.DrawTextLayout(
                vec2((0., 0.)),
                &layout,
                &self.solid,
                D2D1_DRAW_TEXT_OPTIONS_NO_SNAP,
            );
            self.rt.SetTransform(&matrix(k, 0., 0.));
            if f < 1. {
                self.rt.PopAxisAlignedClip()
            }
        }
    }
}
