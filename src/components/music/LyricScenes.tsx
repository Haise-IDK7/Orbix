import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { LyricLine } from "../lyrics/lrc";

interface Clock {
	position_ms?: number;
	position_updated_at?: number;
	is_playing: boolean;
}

export function Karaoke({ line, end, clock }: { line: LyricLine; end: number; clock: Clock }) {
	const { position_ms = 0, position_updated_at = 0, is_playing } = clock;
	const [active, setActive] = useState(-1);
	const words = line.text.split(/\s+/);
	useLayoutEffect(() => {
		const tick = () => {
			const t =
				position_ms +
				(is_playing && position_updated_at ? Math.max(0, Date.now() - position_updated_at) : 0);
			const index =
				line.words?.reduce((last, w, i) => (w.timeMs <= t ? i : last), -1) ??
				Math.floor(((t - line.timeMs) / Math.max(1, end - line.timeMs)) * words.length);
			setActive(Math.min((line.words?.length ?? words.length) - 1, index));
		};
		tick();
		if (!is_playing) return;
		const timer = setInterval(tick, 80);
		return () => clearInterval(timer);
	}, [line, end, position_ms, position_updated_at, is_playing, words.length]);
	const pieces = line.words?.map((w) => w.text) ?? words;
	return (
		<div className="room-karaoke" aria-label={line.text}>
			{pieces.map((s, i) => (
				<span key={i} className={i <= active ? "sung" : ""} aria-hidden="true">
					{s}{" "}
				</span>
			))}
		</div>
	);
}

const stars = [
	[7, 55],
	[21, 29],
	[31, 62],
	[44, 16],
	[53, 44],
	[66, 72],
	[75, 40],
	[92, 55]
];
export function Constellation({ line, index }: { line: string; index: number }) {
	const words = line.split(/\s+/);
	const points = stars.map(([x, y], i) => [x, 12 + ((y + (index % 5) * ((i % 3) + 1) * 7) % 65)]);
	const path = (ids: number[]) => ids.map((i) => points[i].join(",")).join(" ");
	return (
		<div className="room-constellation">
			<svg viewBox="0 0 100 90" preserveAspectRatio="none" aria-hidden="true">
				{[
					[0, 1, 2, 3, 4, 5, 6, 7],
					[0, 2, 4, 6],
					[1, 3],
					[2, 5]
				].map((ids) => (
					<polyline key={ids.join()} points={path(ids)} />
				))}
			</svg>
			{points.map(([x, y], i) => (
				<i key={i} style={{ left: x + "%", top: (y / 90) * 100 + "%" }}>
					{i % 2 === 1 && <small>{words[Math.floor(((i - 1) / 8) * words.length)]}</small>}
				</i>
			))}
		</div>
	);
}

export function Reading({
	lines,
	index,
	size,
	font,
	seek
}: {
	lines: LyricLine[];
	index: number;
	size: number;
	font: string;
	seek?: (ms: number) => void;
}) {
	const box = useRef<HTMLDivElement>(null);
	const current = useRef<HTMLButtonElement>(null);
	useEffect(() => {
		const center = () => {
			const el = current.current,
				view = box.current;
			if (el && view)
				view.scrollTo({
					top: el.offsetTop - view.clientHeight * 0.42 + el.offsetHeight / 2,
					behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth"
				});
		};
		center();
		const observer = new ResizeObserver(center);
		if (box.current) observer.observe(box.current);
		if (current.current) observer.observe(current.current);
		return () => observer.disconnect();
	}, [index, lines, size, font]);
	return (
		<div ref={box} className="room-reading">
			{lines.map((line, i) => (
				<button
					type="button"
					key={i}
					className={i === index ? "current" : ""}
					disabled={!seek}
					ref={i === Math.max(0, index) ? current : undefined}
					onClick={() => seek?.(line.timeMs)}
				>
					{line.text || "♪"}
				</button>
			))}
		</div>
	);
}
