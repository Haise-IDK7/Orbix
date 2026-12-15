//! Parse once per track. The hot path performs two binary searches and no allocation.
#[derive(Debug, serde::Serialize)]
pub struct Word {
    pub text: String,
    pub start: i64,
    pub end: i64,
    pub line: usize,
    pub run: usize,
}
#[derive(Debug, serde::Serialize)]
pub struct Line {
    pub text: String,
    pub start: i64,
    pub first: usize,
    pub count: usize,
}
#[derive(Default, Debug, serde::Serialize)]
pub struct Score {
    pub lines: Vec<Line>,
    pub words: Vec<Word>,
    pub estimated: bool,
}
impl Score {
    pub fn line(&self, t: i64) -> Option<usize> {
        self.lines.partition_point(|l| l.start <= t).checked_sub(1)
    }
    pub fn word(&self, t: i64) -> Option<usize> {
        self.recent(t, 0)
    }
    /// Hold the last visual across breaths without extending karaoke timestamps.
    pub fn recent(&self, t: i64, hold: i64) -> Option<usize> {
        let i = self
            .words
            .partition_point(|w| w.start <= t)
            .checked_sub(1)?;
        (self.words[i].end.saturating_add(hold) > t).then_some(i)
    }
}
fn stamp(s: &str) -> Option<i64> {
    let (m, rest) = s.split_once(':')?;
    let (s, f) = rest.split_once('.').unwrap_or((rest, ""));
    let min = m.parse::<u32>().ok()?;
    let sec = s.parse::<u32>().ok()?;
    if sec >= 60 || min > 1440 || !f.bytes().all(|c| c.is_ascii_digit()) {
        return None;
    }
    let ms = f
        .bytes()
        .take(3)
        .chain([b'0'; 3])
        .take(3)
        .fold(0, |a, b| a * 10 + (b - b'0') as i64);
    Some(min as i64 * 60000 + sec as i64 * 1000 + ms)
}
pub fn parse(lrc: &str, duration: i64) -> Score {
    let mut offset = 0;
    let mut entries = Vec::new();
    for raw in lrc.trim_start_matches('\u{feff}').lines().take(3000) {
        let mut rest = raw.trim();
        if let Some(n) = rest
            .strip_prefix("[offset:")
            .and_then(|t| t.strip_suffix(']'))
        {
            offset = n.trim().parse::<i32>().unwrap_or(0) as i64;
            continue;
        }
        let mut times = Vec::new();
        while let Some((tag, tail)) = rest.strip_prefix('[').and_then(|v| v.split_once(']')) {
            let Some(t) = stamp(tag) else { break };
            times.push(t);
            rest = tail.trim_start();
            if times.len() == 16 {
                break;
            }
        }
        if rest.len() > 2048 {
            continue;
        }
        for &time in &times {
            if entries.len() < 3000 {
                entries.push((time, rest, times[0]))
            }
        }
    }
    entries.sort_by_key(|e| e.0);
    let mut score = Score::default();
    let mut run = 0;
    for (i, &(time, mut raw, original)) in entries.iter().enumerate() {
        let start = (time - offset).max(0);
        let end = entries.get(i + 1).map(|e| e.0 - offset).unwrap_or_else(|| {
            if duration > start {
                duration
            } else {
                start + 4200
            }
        });
        if end <= start {
            continue;
        }
        if raw.is_empty() {
            run = score.words.len();
            continue;
        }
        let first = score.words.len();
        let mut anchor = start;
        let mut line = String::new();
        let mut from = 0;
        loop {
            let marker = raw[from..].find('<').map(|p| p + from);
            let mut next = end;
            let mut tail = None;
            if let Some(p) = marker {
                if let Some((tag, suffix)) = raw[p + 1..].split_once('>') {
                    if let Some(t) = stamp(tag) {
                        next = (t + time - original - offset).clamp(anchor, end);
                        tail = Some(suffix);
                    }
                }
                if tail.is_none() {
                    from = p + 1;
                    continue;
                }
            }
            let group = &raw[..marker.unwrap_or(raw.len())];
            let tokens: Vec<_> = group.split_whitespace().collect();
            if tokens.len() > 1
                || (!tokens.is_empty()
                    && original == time
                    && marker.is_none()
                    && raw == entries[i].1
                    && !raw.contains('<'))
            {
                score.estimated = true
            }
            let weight = |s: &str| s.chars().count().clamp(2, 10) as i64;
            let total: i64 = tokens.iter().map(|s| weight(s)).sum();
            let mut elapsed = 0;
            // Limit inferred holds when a line is followed by an instrumental break.
            let span = if tail.is_none() {
                (next - anchor).min(2200 + tokens.len() as i64 * 850)
            } else {
                next - anchor
            };
            for token in tokens {
                let begin = anchor + span * elapsed / total;
                elapsed += weight(token);
                let finish = anchor + span * elapsed / total;
                if finish <= begin {
                    continue;
                }
                if !line.is_empty() {
                    line.push(' ')
                }
                line.push_str(token);
                score.words.push(Word {
                    text: token.into(),
                    start: begin,
                    end: finish,
                    line: score.lines.len(),
                    run,
                });
            }
            let Some(suffix) = tail else { break };
            anchor = next;
            raw = suffix;
            from = 0;
        }
        if !line.is_empty() {
            score.lines.push(Line {
                text: line,
                start,
                first,
                count: score.words.len() - first,
            })
        }
        if score.words.len() >= 20000 {
            break;
        }
    }
    score
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn anchors_and_silence() {
        let s = parse(
            "[00:01.20]<00:01.30>Hoy <00:01.873>sí<00:03.00>\n[00:06.00]Más",
            8000,
        );
        assert_eq!(s.word(1299), None);
        assert_eq!(s.word(1872), Some(0));
        assert_eq!(s.word(1873), Some(1));
        assert_eq!(s.word(3200), None);
        assert_eq!(s.recent(3200, 350), Some(1));
        assert_eq!(s.recent(3600, 350), None);
        assert_eq!(s.lines[0].text, "Hoy sí");
    }
    #[test]
    fn mixed_groups_and_repeats() {
        let s = parse(
            "[offset:+20]\n[00:01.0][00:05.00]uno dos <00:02.5>tres<00:03.00>",
            8000,
        );
        assert!(s.estimated);
        assert_eq!(s.words[2].start, 2480);
        assert_eq!(s.words[5].start, 6480);
        assert_eq!(s.word(970), None)
    }
    #[test]
    fn invalid_input_and_breaks() {
        let s = parse("[99:99]bad\n[00:01]a <3\n[00:02]\n[00:04]luz", 6000);
        assert_eq!(s.words[2].run, 2);
        assert_eq!(s.word(2100), None);
        assert_eq!(s.line(500), None);
    }
    #[test]
    fn demo() {
        let s = parse(crate::DEMO, 29000);
        assert!(!s.estimated);
        assert_eq!(s.lines.len(), 8);
        assert_eq!(s.word(8500), Some(10))
    }
}
