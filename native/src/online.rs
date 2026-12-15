//! Network-independent adapters, shared by WinHTTP and fixture tests.
use serde::Deserialize;
use std::collections::HashMap;
pub type Response = Result<String, &'static str>;

pub fn encode(s: &str) -> String {
    let mut out = String::new();
    for b in s.bytes() {
        if b.is_ascii_alphanumeric() || b"-_.~".contains(&b) {
            out.push(b as char)
        } else {
            use std::fmt::Write;
            let _ = write!(out, "%{b:02X}");
        }
    }
    out
}
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct Track {
    duration: Option<f64>,
    synced_lyrics: Option<String>,
    instrumental: Option<bool>,
}
pub fn lyrics(
    title: &str,
    artist: &str,
    duration: i64,
    get: impl Fn(&str, &str) -> Response,
) -> Response {
    let clean = title
        .split(" (")
        .next()
        .unwrap_or(title)
        .split(" [")
        .next()
        .unwrap_or(title);
    let primary = artist.split(", ").next().unwrap_or(artist);
    let mut previous = String::new();
    for (t, a) in [(title, artist), (clean, primary)] {
        let mut path = format!("/api/search?track_name={}", encode(t.trim()));
        if !a.trim().is_empty() {
            path.push_str("&artist_name=");
            path.push_str(&encode(a.trim()))
        }
        if previous == path {
            continue;
        }
        let body = get("lrclib.net", &path)?;
        let candidates: Vec<Track> =
            serde_json::from_str(&body).map_err(|_| "Respuesta de LRCLIB inválida")?;
        let diff = |r: &Track| {
            if duration > 0 {
                r.duration.map_or(0, |d| {
                    (duration.saturating_sub((d * 1000.) as i64)).saturating_abs()
                })
            } else {
                0
            }
        };
        if let Some(best) = candidates
            .into_iter()
            .filter(|r| {
                diff(r) <= 8000
                    && (r.instrumental == Some(true)
                        || r.synced_lyrics
                            .as_ref()
                            .is_some_and(|s| !s.trim().is_empty()))
            })
            .min_by_key(|r| (r.synced_lyrics.is_none(), diff(r)))
        {
            return best.synced_lyrics.ok_or("Instrumental");
        }
        previous = path;
    }
    Err("Sin letra sincronizada  ·  Arrastra un archivo .lrc")
}

fn decode(text: &str) -> String {
    text.replace("&#39;", "'")
        .replace("&apos;", "'")
        .replace("&quot;", "\"")
        .replace("&lt;", "<")
        .replace("&gt;", ">")
        .replace("&amp;", "&")
}
/// A provider may collapse newlines. Never attach shifted translations.
pub fn translate(
    lines: &[String],
    target: &str,
    get: impl Fn(&str, &str) -> Response,
) -> Result<Vec<String>, &'static str> {
    let mut seen = HashMap::new();
    let mut unique = Vec::new();
    for s in lines {
        if s.len() > 450 {
            return Err("Línea demasiado larga para MyMemory");
        }
        seen.entry(s).or_insert_with(|| {
            unique.push(s.as_str());
            unique.len() - 1
        });
    }
    let mut result = Vec::new();
    let mut source = "autodetect".to_string();
    let mut budget = 64;
    let mut request = |q: &str, source: &str| {
        if budget == 0 {
            return Err("Límite de solicitudes por canción");
        }
        budget -= 1;
        let path = format!(
            "/get?q={}&langpair={}%7C{}",
            encode(q),
            encode(source),
            encode(target)
        );
        let json: serde_json::Value =
            serde_json::from_str(&get("api.mymemory.translated.net", &path)?)
                .map_err(|_| "Respuesta de traducción inválida")?;
        if json["quotaFinished"] == true || json["responseStatus"] == 429 {
            return Err("Cuota de MyMemory agotada");
        }
        if json["responseStatus"] != 200 && json["responseStatus"] != "200" {
            return Err("MyMemory no pudo traducir");
        }
        let data = &json["responseData"];
        Ok((
            decode(data["translatedText"].as_str().ok_or("Sin traducción")?),
            data["detectedLanguage"]
                .as_str()
                .unwrap_or_default()
                .to_lowercase(),
        ))
    };
    let mut i = 0;
    while i < unique.len() {
        let mut end = i + 1;
        let mut bytes = unique[i].len();
        while end < unique.len() && bytes + unique[end].len() < 450 {
            bytes += unique[end].len() + 1;
            end += 1
        }
        let (raw, lang) = request(&unique[i..end].join("\n"), &source)?;
        if source == "autodetect" && lang.len() == 2 && lang.bytes().all(|b| b.is_ascii_lowercase())
        {
            if lang == target {
                return Err("La letra ya está en este idioma");
            }
            source = lang;
        }
        if raw.lines().count() == end - i {
            result.extend(raw.lines().map(|s| s.trim().to_string()))
        } else {
            for line in &unique[i..end] {
                result.push(request(line, &source)?.0)
            }
        }
        i = end;
    }
    Ok(lines.iter().map(|s| result[seen[s]].clone()).collect())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn choose_recording() {
        let out = lyrics("Sí & no", "", 40000, |_, path| {
            assert!(path.ends_with("S%C3%AD%20%26%20no"));
            Ok(
                r#"[{"duration":56,"syncedLyrics":"otro"},{"duration":41,"syncedLyrics":"tema"}]"#
                    .into(),
            )
        });
        assert_eq!(out.unwrap(), "tema")
    }
    #[test]
    fn translate_chorus() {
        let r = translate(&["Hi".into(), "You".into(), "Hi".into()], "es", |_, p| {
            assert!(p.contains("Hi%0AYou&"));
            Ok(r#"{"responseStatus":200,"responseData":{"translatedText":"Hola\nTú","detectedLanguage":"en"}}"#.into())
        });
        assert_eq!(r.unwrap(), ["Hola", "Tú", "Hola"])
    }
    #[test]
    fn quota() {
        assert!(translate(&["Hi".into()], "es", |_, _| Ok(
            r#"{"responseStatus":429}"#.into()
        ))
        .is_err())
    }
}
