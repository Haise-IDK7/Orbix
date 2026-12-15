//! Normalize common browser metadata before consulting independent catalogs.
use crate::{
    online::{self, encode, Response},
    score::{parse, Score},
    timed,
};
use serde_json::Value;

#[derive(Clone, Debug)]
pub struct Song {
    pub title: String,
    pub artist: String,
    pub duration: i64,
}
fn key(s: &str) -> String {
    s.to_lowercase()
        .chars()
        .filter(|c| c.is_alphanumeric())
        .collect()
}
fn clean(s: &str) -> &str {
    let mut s = s.trim();
    while let Some((i, _)) = s.rmatch_indices(['(', '[', '|']).next() {
        let suffix = s[i..].to_lowercase();
        if ![
            "official",
            "video",
            "lyrics",
            "lyric",
            "letra",
            "audio",
            "visualizer",
            "sub español",
            "subtitulado",
            "4k",
            "hd",
            "feat.",
            "ft.",
        ]
        .iter()
        .any(|a| suffix.contains(a))
        {
            break;
        }
        s = s[..i].trim_end()
    }
    s
}
impl Song {
    pub fn new(title: &str, artist: &str, duration: i64) -> Self {
        let artist = artist
            .trim()
            .trim_end_matches(" - Topic")
            .trim_end_matches("VEVO")
            .trim();
        let title = clean(
            title
                .trim_end_matches(" - YouTube Music")
                .trim_end_matches(" - YouTube"),
        );
        let (a, t) = [" - ", " – ", " — "]
            .iter()
            .find_map(|sep| title.split_once(sep))
            .filter(|(a, t)| {
                !a.trim().is_empty()
                    && !t.trim().is_empty()
                    && !["live", "remix", "remaster", "acoustic", "version"]
                        .iter()
                        .any(|s| t.to_lowercase().contains(s) && !key(a).contains(&key(artist)))
            })
            .unwrap_or((artist, title));
        Self {
            artist: a.trim().chars().take(160).collect(),
            title: clean(t)
                .trim_matches(['"', '“', '”'])
                .chars()
                .take(240)
                .collect(),
            duration,
        }
    }
    pub fn query(&self) -> String {
        format!(
            "/search?q={}&limit=12",
            encode(format!("{} {}", self.artist, self.title).trim())
        )
    }
    pub fn art(&self, body: &str) -> Option<String> {
        let data: Value = serde_json::from_str(body).ok()?;
        let artist = key(&self.artist);
        let title = key(&self.title);
        if title.is_empty() {
            return None;
        }
        let mut candidates = data["data"]
            .as_array()?
            .iter()
            .filter_map(|v| {
                let name = key(v["artist"]["name"].as_str()?);
                let album = v["album"]["cover_xl"].as_str()?;
                let diff = (v["duration"].as_i64()?.checked_mul(1000)?).abs_diff(self.duration);
                let exact = key(v["title"].as_str()?) == title;
                if !exact && (artist.is_empty() || key(v["title_short"].as_str()?) != title) {
                    return None;
                }
                let matched = !name.is_empty()
                    && !artist.is_empty()
                    && (artist == name || artist.starts_with(&name) || name.starts_with(&artist));
                if (!matched && (!artist.is_empty() || self.duration == 0 || diff > 3000))
                    || (self.duration > 0 && diff > 16000)
                {
                    return None;
                }
                let (host, path) = album.strip_prefix("https://")?.split_once('/')?;
                if !host.ends_with(".dzcdn.net")
                    || !host
                        .bytes()
                        .all(|b| b.is_ascii_alphanumeric() || b".-".contains(&b))
                    || !path.starts_with("images/cover/")
                    || !path.ends_with(".jpg")
                {
                    return None;
                }
                Some((
                    (
                        !exact,
                        name != artist,
                        if self.duration > 0 { diff } else { 0 },
                    ),
                    album,
                ))
            })
            .collect::<Vec<_>>();
        candidates.sort_by_key(|c| c.0);
        let first = candidates.first()?;
        if artist.is_empty() && candidates.iter().any(|c| c.1 != first.1) {
            return None;
        }
        Some(first.1.into())
    }
}
#[derive(serde::Serialize)]
pub struct Match {
    pub score: Score,
    pub source: &'static str,
}
pub fn search(
    song: &Song,
    get: impl Fn(&str, &str) -> Response + Sync,
) -> Result<Match, &'static str> {
    let d = song.duration;
    let title = encode(&song.title);
    let artist = encode(&song.artist);
    let mut params = format!("s={title}&a={artist}");
    if d > 0 {
        params.push_str(&format!("&d={}", d / 1000))
    }
    let sources = [
        (
            "Better Lyrics",
            "api.betterlyrics.org",
            format!("/getLyrics?{params}"),
        ),
        (
            "Unison",
            "unison.betterlyrics.org",
            format!("/lyrics?song={title}&artist={artist}"),
        ),
        (
            "QQ",
            "api.betterlyrics.org",
            format!("/qq/getLyrics?{params}"),
        ),
    ];
    // LRCLIB runs alongside the precise providers so line times are ready on a miss.
    std::thread::scope(|scope| {
        let line = scope.spawn(|| online::lyrics(&song.title, &song.artist, d, &get));
        let mut fallback = None;
        for (source, host, path) in sources {
            let Ok(raw) = get(host, &path) else { continue };
            let Some(score) = timed::decode(&raw, source, d) else {
                continue;
            };
            if score.words.is_empty()
                || score
                    .words
                    .last()
                    .is_some_and(|w| d > 0 && w.end > d.saturating_add(10000))
            {
                continue;
            }
            if !score.estimated {
                return Ok(Match { score, source });
            }
            if fallback.is_none() {
                fallback = Some(Match { score, source })
            }
        }
        let result = line.join().map_err(|_| "Error de búsqueda")?;
        if let Ok(raw) = &result {
            let score = parse(raw, d);
            if !score.words.is_empty() && (!score.estimated || fallback.is_none()) {
                return Ok(Match {
                    score,
                    source: "LRCLIB",
                });
            }
        }
        fallback.ok_or_else(|| {
            result
                .err()
                .unwrap_or("Sin letra sincronizada  ·  Arrastra un .lrc")
        })
    })
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn youtube_title() {
        let s = Song::new("Muse – Uprising (Official Video) [HD]", "MuseVEVO", 303000);
        assert_eq!(s.title, "Uprising");
        assert_eq!(s.artist, "Muse")
    }
    #[test]
    fn reject_wrong_covers() {
        let s = Song::new("Test", "Artist - Topic", 200000);
        let raw = r#"{"data":[{"title":"Test","artist":{"name":"Artist"},"duration":200,"album":{"cover_xl":"https://cdn-images.dzcdn.net/images/cover/abcd/1000.jpg"}}]}"#;
        assert!(s.art(raw).is_some());
        for bad in [
            raw.replace("Artist", "Other"),
            raw.replace("200", "260"),
            raw.replace("dzcdn.net", "example.org"),
        ] {
            assert!(s.art(&bad).is_none())
        }
    }
    #[test]
    fn no_timing_downgrade() {
        let song = Song::new("a", "b", 5000);
        let result = search(&song, |host, path| {
            if host == "lrclib.net" {
                return Ok(r#"[{"syncedLyrics":"[00:01]line only"}]"#.into());
            }
            if path.starts_with("/qq/") {
                return Ok(
                    r#"{"lyrics":"<q LyricContent='[1000,300]a(1000,100)b(1200,100)'/>"}"#.into(),
                );
            }
            Err("404")
        });
        assert_eq!(result.unwrap().source, "QQ");
    }
    #[test]
    fn line_fallback() {
        let r = search(&Song::new("a", "b", 5000), |h, _| {
            if h == "lrclib.net" {
                Ok(r#"[{"syncedLyrics":"[00:01]line only"}]"#.into())
            } else {
                Err("offline")
            }
        })
        .unwrap();
        assert_eq!(r.source, "LRCLIB");
        assert!(r.score.estimated)
    }
}
