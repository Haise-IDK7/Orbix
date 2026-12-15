import { useEffect, useRef } from "react";
import type { LyricLine } from "../lyrics/lrc";

export function Reading({
	lines,
	index,
	size,
	font,
	translated,
	instant,
	seek
}: {
	lines: LyricLine[];
	index: number;
	size: number;
	font: string;
	instant: boolean;
	translated?: string[];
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
					behavior:
						instant || matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth"
				});
		};
		center();
		const observer = new ResizeObserver(center);
		if (box.current) observer.observe(box.current);
		if (current.current) observer.observe(current.current);
		return () => observer.disconnect();
	}, [index, lines, size, font, instant]);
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
					{translated?.[i] && <span className="reading-translation">{translated[i]}</span>}
				</button>
			))}
		</div>
	);
}
