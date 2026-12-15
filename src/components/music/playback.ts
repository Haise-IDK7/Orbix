import { useLayoutEffect, useState } from "react";
import { findActiveLine, type LyricLine } from "../lyrics/lrc";

export interface Playback {
	position_ms: number;
	position_updated_at: number;
	duration_ms: number;
	is_playing: boolean;
}
export function playbackPosition(clock: Playback) {
	const elapsed =
		clock.is_playing && clock.position_updated_at > 0
			? Math.max(0, Date.now() - clock.position_updated_at)
			: 0;
	return Math.max(0, Math.min(clock.duration_ms || Infinity, clock.position_ms + elapsed));
}

/** Re-render on word boundaries only. The clock also realigns after seeks,
 * pauses, background suspension and late Windows timeline updates. */
export function useWordIndex(words: LyricLine[], clock: Playback) {
	const [index, setIndex] = useState(-1);
	useLayoutEffect(() => {
		let timer = 0;
		const tick = () => {
			const time = playbackPosition(clock);
			const active = findActiveLine(words, time);
			setIndex(active);
			const next = words[active + 1];
			if (clock.is_playing && next && (!clock.duration_ms || next.timeMs <= clock.duration_ms))
				timer = window.setTimeout(tick, Math.max(1, next.timeMs - time));
		};
		tick();
		return () => clearTimeout(timer);
	}, [words, clock.position_ms, clock.position_updated_at, clock.duration_ms, clock.is_playing]);
	return index;
}
