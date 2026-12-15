//! Word-aligned TTML and QQ QRC. Keep provider boundaries, including gaps.
//! Only inferred groups pass through the ordinary line timing estimator.
use crate::score::{parse, Line, Score, Word};
use roxmltree::{Document, ParsingOptions};
type Segment = (i64, i64, String);
fn time(raw: &str) -> Option<i64> {
    let raw = raw.trim();
    if let Some(ms) = raw.strip_suffix("ms") {
        return ms
            .parse::<i64>()
            .ok()
            .filter(|v| (0..=86400000).contains(v));
    }
    let mut sec = 0.;
    for part in raw.trim_end_matches('s').split(':') {
        sec = sec * 60. + part.parse::<f64>().ok()?;
    }
    (0.0..=86400.)
        .contains(&sec)
        .then(|| (sec * 1000.).round() as i64)
}
fn xml(s: &str) -> Option<Document<'_>> {
    if s.len() > 1024 * 1024 {
        return None;
    }
    Document::parse_with_options(
        s,
        ParsingOptions {
            allow_dtd: false,
            nodes_limit: 60000,
        },
    )
    .ok()
}
fn append(score: &mut Score, parts: Vec<Segment>) {
    let first = score.words.len();
    let mut run = score.words.last().map_or(0, |w| w.run);
    let mut text = String::new();
    for (start, end, s) in parts {
        if start < 0
            || end <= start
            || end > 86400000
            || s.trim().is_empty()
            || s.len() > 2048
            || score.words.len() >= 20000
        {
            continue;
        }
        if let Some(prev) = score.words.last_mut() {
            if prev.start >= start {
                continue;
            }
            if start - prev.end > 2300 {
                run = first
            }
            prev.end = prev.end.min(start)
        }
        let total = s.split_whitespace().count();
        if total > 1 {
            score.estimated = true
        }
        for (i, token) in s.split_whitespace().enumerate() {
            let at = |n: usize| start + (end - start) * n as i64 / total as i64;
            if at(i) == at(i + 1) {
                continue;
            }
            if !text.is_empty() {
                text.push(' ')
            }
            text.push_str(token);
            score.words.push(Word {
                text: token.into(),
                start: at(i),
                end: at(i + 1),
                line: score.lines.len(),
                run,
            });
        }
    }
    if score.words.len() > first {
        score.lines.push(Line {
            start: score.words[first].start,
            text,
            first,
            count: score.words.len() - first,
        })
    }
}
pub fn ttml(raw: &str) -> Option<Score> {
    let doc = xml(raw)?;
    let mut score = Score::default();
    for p in doc
        .descendants()
        .filter(|n| n.has_tag_name("p") && n.ancestors().any(|p| p.has_tag_name("body")))
        .take(3000)
    {
        let mut parts: Vec<Segment> = vec![];
        let mut boundary = true;
        for n in p.children() {
            if n.is_text() {
                boundary |= n.text().is_some_and(|s| s.chars().any(char::is_whitespace));
                continue;
            }
            if !n.has_tag_name("span")
                || n.attributes().any(|a| {
                    a.name() == "role" && matches!(a.value(), "x-bg" | "x-translation" | "x-roman")
                })
            {
                continue;
            }
            let (Some(a), Some(b)) = (
                n.attribute("begin").and_then(time),
                n.attribute("end").and_then(time),
            ) else {
                continue;
            };
            let value: String = n
                .descendants()
                .filter(|n| n.is_text())
                .filter_map(|n| n.text())
                .collect();
            let t = value.trim();
            if t.is_empty() {
                boundary = true;
                continue;
            }
            // Adjacent spans without intervening whitespace often split a single word into syllables.
            if !boundary
                && !value.starts_with(char::is_whitespace)
                && !t
                    .chars()
                    .any(|c| matches!(c as u32,0x3040..=0x9fff|0xac00..=0xd7af))
            {
                if let Some(last) = parts.last_mut() {
                    last.1 = b;
                    last.2.push_str(t);
                }
            } else {
                parts.push((a, b, t.into()))
            }
            boundary = value.ends_with(char::is_whitespace);
        }
        if parts.is_empty() {
            if let (Some(a), Some(b)) = (
                p.attribute("begin").and_then(time),
                p.attribute("end").and_then(time),
            ) {
                let t = p
                    .descendants()
                    .filter(|n| n.is_text())
                    .filter_map(|n| n.text())
                    .collect::<String>();
                parts.push((a, b, t));
                score.estimated = true
            }
        }
        append(&mut score, parts)
    }
    (!score.words.is_empty()).then_some(score)
}
pub fn qrc(raw: &str) -> Option<Score> {
    if raw.len() > 1024 * 1024 {
        return None;
    }
    // Some QRC envelopes contain unescaped quotes in the lyric attribute.
    // Extract just that bounded field as plain text when XML validation fails.
    let doc = xml(raw);
    let body = doc
        .as_ref()
        .and_then(|doc| doc.descendants().find_map(|n| n.attribute("LyricContent")))
        .or_else(|| {
            raw.split_once("LyricContent=\"")?
                .1
                .rsplit_once("\"/>")
                .map(|v| v.0)
        })?;
    let mut score = Score::default();
    // XML attribute newlines may have been normalized to spaces.
    for row in body.split('[').take(3000) {
        let Some((header, mut tail)) = row.split_once(']') else {
            continue;
        };
        let Some(start) = header
            .split_once(',')
            .and_then(|(s, _)| s.parse::<u32>().ok())
        else {
            continue;
        };
        if start == 0 && tail.contains(" - ") {
            continue;
        }
        let mut parts = Vec::new();
        while let Some((word, after)) = tail.split_once('(') {
            let Some((tag, rest)) = after.split_once(')') else {
                break;
            };
            tail = rest;
            let Some((a, d)) = tag.split_once(',') else {
                continue;
            };
            if let (Ok(a), Ok(d)) = (a.parse::<u32>(), d.parse::<u32>()) {
                parts.push((a as i64, a as i64 + d as i64, word.trim().into()))
            }
        }
        append(&mut score, parts);
    }
    (!score.words.is_empty()).then_some(score)
}
pub fn decode(body: &str, kind: &str, d: i64) -> Option<Score> {
    let data: serde_json::Value = serde_json::from_str(body).ok()?;
    match kind {
        "Better Lyrics" => ttml(data["ttml"].as_str()?),
        "QQ" => qrc(data["lyrics"].as_str()?),
        "Unison" => {
            let raw = data["data"]["lyrics"].as_str()?;
            match data["data"]["format"].as_str()? {
                "ttml" => ttml(raw),
                "lrc" => Some(parse(raw, d)),
                _ => None,
            }
        }
        _ => None,
    }
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn syllables_gaps_and_seconds() {
        let s=ttml(r#"<tt><body><p><span begin="1.2" end="1.4">Ho</span><span begin="1.4" end="1.6">la</span> <span begin="0:02.00" end="00:00:03.25">luz</span></p></body></tt>"#).unwrap();
        assert_eq!(s.lines[0].text, "Hola luz");
        assert_eq!(s.word(1700), None);
        assert_eq!(s.words[1].end, 3250);
        assert!(!s.estimated)
    }
    #[test]
    fn qrc_word_and_whitespace() {
        let s=qrc(r#"<Lyric_1 LyricContent="[10,240]Sol(10,100) (110,40)y(150,100)[800,200]mar(800,200)"/>"#).unwrap();
        assert_eq!(s.lines.len(), 2);
        assert_eq!(s.words[1].start, 150);
        assert_eq!(s.word(600), None)
    }
    #[test]
    fn qrc_unescaped_quote() {
        let s = qrc(r#"<Lyric_1 LyricContent="[100,200]a"b(100,200)"/>"#).unwrap();
        assert_eq!(s.words[0].end, 300);
    }
    #[test]
    fn malformed() {
        assert!(ttml("<p>").is_none());
        assert!(qrc("<q/>").is_none());
        assert_eq!(time("NaN"), None)
    }
}
