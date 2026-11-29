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
		let frame = 0;
		const tick = () => {
			setIndex(findActiveLine(words, playbackPosition(clock)));
			if (clock.is_playing) frame = requestAnimationFrame(tick);
		};
		tick();
		return () => cancelAnimationFrame(frame);
	}, [words, clock.position_ms, clock.position_updated_at, clock.duration_ms, clock.is_playing]);
	return index;
}
