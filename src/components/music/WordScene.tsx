import { useMemo, type CSSProperties } from "react";
import { useActiveLyricIndex } from "../../hooks/useLyrics";
import type { LyricLine } from "../lyrics/lrc";
import { wordScore, type SungWord } from "./wordScore";

const stars = [
	[48, 45],
	[31, 26],
	[17, 58],
	[38, 74],
	[53, 19],
	[71, 36],
	[61, 67],
	[82, 70],
	[85, 24],
	[28, 49],
	[50, 82],
	[68, 52]
];
function position(slot: number, page: number) {
	const [x, y] = stars[slot];
	return { x: page % 2 ? 100 - x : x, y: page % 3 === 2 ? 100 - y : y };
}
function StarMap({ words, active }: { words: SungWord[]; active: number }) {
	const runStart = words[active].runStart;
	const page = Math.floor((active - runStart) / stars.length);
	const start = runStart + page * stars.length;
	const visible = words.slice(start, active + 1);
	return (
		<div className="star-map" key={start} aria-label={words[active].text} role="img">
			<svg
				className="star-links"
				viewBox="0 0 100 100"
				preserveAspectRatio="none"
				aria-hidden="true"
			>
				{visible.map((word, i) => {
					if (i === 0) return null;
					const target = position(i, page);
					const parents = i >= 3 && i % 2 === 1 ? [i - 1, i - 3] : [i - 1];
					return parents.map((from) => {
						const p = position(from, page);
						return (
							<line
								key={i + "-" + from}
								data-word={word.text}
								className={i === visible.length - 1 ? "arriving" : ""}
								x1={p.x}
								y1={p.y}
								x2={target.x}
								y2={target.y}
								style={{ transformOrigin: p.x + "% " + p.y + "%" }}
							/>
						);
					});
				})}
			</svg>
			{visible.map((word, i) => {
				const { x, y } = position(i, page);
				const now = start + i === active;
				return (
					<div
						key={start + i}
						className={"star-node" + (now ? " current" : "")}
						aria-hidden="true"
						style={
							{
								left: x + "%",
								top: y + "%",
								"--label-room": Math.min(54, 2 * Math.min(x, 100 - x) - 2) + "cqw"
							} as CSSProperties
						}
					>
						<i className="star-spark" />
						<span className="star-label">{word.text}</span>
					</div>
				);
			})}
		</div>
	);
}

interface Props {
	scene: "constellation" | "focus" | "karaoke";
	lines: LyricLine[];
	index: number;
	media: {
		duration_ms: number;
		position_ms: number;
		position_updated_at: number;
		is_playing: boolean;
	};
}
export function WordScene({ scene, lines, index, media }: Props) {
	const words = useMemo(() => wordScore(lines, media.duration_ms), [lines, media.duration_ms]);
	const active = useActiveLyricIndex(words, {
		positionMs: media.position_ms,
		updatedAt: media.position_updated_at,
		isPlaying: media.is_playing
	});
	const current = words[active];
	const onLine = !!current && current.line === index;
	if (scene === "karaoke") {
		// Render only this line; keep every word visible before its first timestamp.
		const lineWords = words.filter((w) => w.line === index);
		return (
			<div className="room-phrase">
				<div className="room-karaoke" aria-label={lines[index]?.text}>
					{lineWords.map((w, i) => (
						<span
							key={i}
							aria-hidden="true"
							className={onLine && w.timeMs <= current.timeMs ? "sung" : ""}
						>
							{w.text}{" "}
						</span>
					))}
				</div>
				<div className="room-next">{lines[index + 1]?.text}</div>
			</div>
		);
	}
	if (!onLine) return null;
	if (scene === "constellation") return <StarMap words={words} active={active} />;
	const previous = words[active - 1],
		next = words[active + 1];
	return (
		<div className="word-focus" key={active} aria-label={current.text}>
			<div className="word-before" aria-hidden="true">
				{previous?.runStart === current.runStart ? previous.text : ""}
			</div>
			<strong>{current.text}</strong>
			<div className="word-after" aria-hidden="true">
				{next?.runStart === current.runStart ? next.text : ""}
			</div>
		</div>
	);
}
