import { useLayoutEffect, useRef } from "react";
import { useReducedMotion } from "framer-motion";
import type { SungWord } from "./wordScore";

const anchors = [
	[45, 46],
	[26, 31],
	[14, 58],
	[36, 72],
	[53, 26],
	[72, 36],
	[60, 59],
	[82, 66],
	[83, 24],
	[33, 48],
	[51, 78],
	[69, 51]
];
const frameMs = 1000 / 60;

import type { LyricTransition } from "./preferences";
export function StarCanvas({
	appearance,
	transition = "rise",
	words,
	active,
	playing
}: {
	appearance?: string;
	transition?: LyricTransition;
	words: SungWord[];
	active: number;
	playing: boolean;
}) {
	const canvas = useRef<HTMLCanvasElement>(null);
	const reduce = useReducedMotion() || transition === "none";
	const previous = useRef(-1);
	useLayoutEffect(() => {
		const el = canvas.current;
		const ctx = el?.getContext("2d");
		if (!el || !ctx) return;
		const run = words[active].runStart;
		const page = Math.floor((active - run) / anchors.length);
		const start = run + page * anchors.length;
		const arrives = previous.current === active - 1 && playing && !reduce;
		previous.current = active;
		const began = performance.now();
		const duration = Math.min(
			210,
			Math.max(
				65,
				((words[active + 1]?.timeMs ?? words[active].timeMs + 350) - words[active].timeMs) * 0.55
			)
		);
		const style = getComputedStyle(el);
		const fontFamily = style.fontFamily;
		const color = style.color;
		const weight = style.fontWeight;
		const glow = parseFloat(style.getPropertyValue("--halo-radius")) || 0;
		let fontSize = 32;
		let width = 1,
			height = 1,
			frame = 0,
			last = -Infinity;
		function draw(now: number) {
			if (!ctx) return;
			ctx.clearRect(0, 0, width, height);
			const t = reduce ? 0 : now / 2200;
			const progress = arrives ? Math.min(1, (now - began) / duration) : 1;
			const ease = 1 - (1 - progress) ** 3;
			const points = anchors
				.slice(0, active - start + 1)
				.map(([x, y], i) => [
					(width * ((page % 2 ? 100 - x : x) + Math.sin(t + i) * 0.85)) / 100,
					(height * (y + Math.cos(t * 0.8 + i * 1.7) * 1.4)) / 100
				]);
			ctx.lineWidth = 1;
			ctx.strokeStyle = "rgba(255,255,255,.68)";
			for (let i = 1; i < points.length; i++) {
				const [x, y] = points[i];
				const fraction = i === points.length - 1 ? ease : 1;
				for (const from of i >= 3 && i % 2 ? [i - 1, i - 3] : [i - 1]) {
					const [a, b] = points[from];
					ctx.beginPath();
					ctx.moveTo(a, b);
					ctx.lineTo(a + (x - a) * fraction, b + (y - b) * fraction);
					ctx.stroke();
				}
			}
			const base = Math.min(width / 10, height / 7, fontSize);
			points.forEach(([x, y], i) => {
				const current = start + i === active;
				const size = current ? base * (0.72 + 0.28 * ease) : Math.max(10, base * 0.31);
				const radius = current ? 4 + 4 * ease : 2;
				ctx.fillStyle = current ? color : "white";
				ctx.beginPath();
				ctx.moveTo(x, y - radius);
				ctx.quadraticCurveTo(x, y, x + radius, y);
				ctx.quadraticCurveTo(x, y, x, y + radius);
				ctx.quadraticCurveTo(x, y, x - radius, y);
				ctx.quadraticCurveTo(x, y, x, y - radius);
				ctx.fill();
				if (current) {
					ctx.beginPath();
					const ring = radius + 3 + 8 * ease;
					ctx.arc(x, y, ring, 0, Math.PI * 2);
					ctx.moveTo(x - ring - 5, y);
					ctx.lineTo(x + ring + 5, y);
					ctx.moveTo(x, y - ring - 5);
					ctx.lineTo(x, y + ring + 5);
					ctx.stroke();
				}
				ctx.font = (current ? weight + " " : "550 ") + size + "px " + fontFamily;
				ctx.textAlign = "center";
				ctx.textBaseline = "top";
				const remaining = current ? 1 - ease : 0;
				ctx.save();
				if (current && glow) {
					ctx.shadowColor = color;
					ctx.shadowBlur = glow * 0.6;
				}
				if (transition === "momentum") {
					ctx.globalAlpha = ease;
					ctx.translate(remaining * size * (active % 2 ? 1 : -1), 0);
				}
				if (transition === "depth") {
					ctx.globalAlpha = ease;
					ctx.translate(0, remaining * size * 0.55);
				}

				ctx.translate(
					x + (transition === "slide" ? size * remaining : 0),
					y + radius + (current ? 12 : 4) + (transition === "rise" ? size * remaining : 0)
				);
				if (transition === "fade") ctx.globalAlpha = 1 - remaining;
				if (transition === "zoom" || transition === "depth")
					ctx.scale(1 - 0.5 * remaining, 1 - 0.5 * remaining);
				if (transition === "focus" && remaining) ctx.filter = "blur(" + remaining * 4 + "px)";
				if (transition === "sweep" && remaining) {
					const w = Math.min(
						ctx.measureText(words[start + i].text).width,
						width * 0.52,
						1.9 * Math.min(x, width - x)
					);
					ctx.beginPath();
					ctx.rect(-w / 2 - 1, -2, (w + 2) * ease, size * 1.5);
					ctx.clip();
				}
				ctx.fillText(
					words[start + i].text,
					0,
					0,
					Math.min(width * 0.52, 1.9 * Math.min(x, width - x))
				);
				ctx.restore();
			});
		}
		function tick(now: number) {
			if (now - last >= frameMs - 0.5) {
				last = Number.isFinite(last) ? now - ((now - last + 0.5) % frameMs) : now;
				draw(now);
			}
			if (playing && !reduce) frame = requestAnimationFrame(tick);
		}
		function resize() {
			if (!el || !ctx) return;
			fontSize = parseFloat(getComputedStyle(el).fontSize);
			width = el.clientWidth;
			height = el.clientHeight;
			const dpr = Math.min(devicePixelRatio, 1.5);
			const w = Math.round(width * dpr),
				h = Math.round(height * dpr);
			if (el.width !== w || el.height !== h) {
				el.width = w;
				el.height = h;
			}
			ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
			draw(performance.now());
		}
		resize();
		const observer = new ResizeObserver(resize);
		observer.observe(el);
		if (playing && !reduce) frame = requestAnimationFrame(tick);
		return () => {
			observer.disconnect();
			cancelAnimationFrame(frame);
		};
	}, [words, active, playing, reduce, transition, appearance]);
	return (
		<canvas
			className="star-stage star-canvas"
			ref={canvas}
			role="img"
			aria-label={words[active].text}
		/>
	);
}
