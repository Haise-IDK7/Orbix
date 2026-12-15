import type { LyricLine } from "../lyrics/lrc";

export interface SungWord {
	text: string;
	timeMs: number;
	endMs?: number;
	line: number;
	runStart: number;
}

/** Enhanced LRC supplies exact anchors. Only the text between two known
 * anchors needs interpolation, including providers with line-only timings. */
export function wordScore(lines: LyricLine[], duration: number) {
	const words: SungWord[] = [];
	let runStart = 0;
	for (const [i, line] of lines.entries()) {
		if (!line.text.trim()) {
			runStart = words.length;
			continue;
		}
		const end = lines[i + 1]?.timeMs ?? (duration > line.timeMs ? duration : line.timeMs + 4000);
		const groups: NonNullable<LyricLine["words"]> = line.words?.length
			? line.words
			: [{ text: line.text, timeMs: line.timeMs }];
		const previousEnd = words[words.length - 1]?.endMs;
		if (previousEnd !== undefined && line.timeMs - previousEnd > 2300) runStart = words.length;
		for (const [j, group] of groups.entries()) {
			const parts = group.text.trim().split(/\s+/u).filter(Boolean);
			const start = Math.min(end, Math.max(line.timeMs, group.timeMs));
			const span = Math.max(0, Math.min(end, group.endMs ?? groups[j + 1]?.timeMs ?? end) - start);
			// Longer words occupy more time, but a short word still has a visible beat.
			const weights = parts.map((p) => Math.max(2, Math.min(9, Array.from(p).length)));
			const total = weights.reduce((a, b) => a + b, 0);
			let elapsed = 0;
			parts.forEach((text, k) => {
				words.push({
					text,
					timeMs: start + Math.round((span * elapsed) / total),
					endMs: start + Math.round((span * (elapsed + weights[k])) / total),
					line: i,
					runStart
				});
				elapsed += weights[k];
			});
		}
	}
	return words;
}
