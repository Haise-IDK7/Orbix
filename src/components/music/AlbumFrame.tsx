import { useEffect, useState, useRef } from "react";

import { listen } from "@tauri-apps/api/event";

/** Sample the cover once per track. Bucket frequent colors so one bright pixel
 * cannot overpower the artwork; keep grayscale covers neutral. */
export function sampleCover(image: HTMLImageElement): string[] {
	const canvas = document.createElement("canvas");
	canvas.width = canvas.height = 32;
	const ctx = canvas.getContext("2d");
	if (!ctx) return [];
	ctx.drawImage(image, 0, 0, 32, 32);
	const { data } = ctx.getImageData(0, 0, 32, 32);
	const buckets = new Map<number, { rgb: number[]; weight: number }>();
	for (let i = 0; i < data.length; i += 4) {
		const rgb = [data[i], data[i + 1], data[i + 2]];
		if (data[i + 3] < 150) continue;
		const hi = Math.max(...rgb),
			lo = Math.min(...rgb);
		const key = (rgb[0] >> 5) * 64 + (rgb[1] >> 5) * 8 + (rgb[2] >> 5);
		const bucket = buckets.get(key) ?? { rgb, weight: 0 };
		bucket.weight += 0.1 + (hi - lo) / 75;
		buckets.set(key, bucket);
	}
	const colors = Array.from(buckets.values()).sort((a, b) => b.weight - a.weight);
	const first = colors[0]?.rgb;
	if (!first) return [];
	const second =
		colors.find(({ rgb }) => Math.hypot(...rgb.map((n, i) => n - first[i])) > 100)?.rgb ?? first;
	return [first, second].map((rgb) => {
		const lift = Math.max(0, 165 - Math.max(...rgb));
		return "rgb(" + rgb.map((n) => n + lift).join(",") + ")";
	});
}

export function AlbumFrame({ lit, scale, beat }: { lit: boolean; scale: number; beat: boolean }) {
	const frame = useRef<SVGSVGElement>(null);
	useEffect(() => {
		const el = frame.current;
		if (!el || !lit || !beat) return;
		const reduced = matchMedia("(prefers-reduced-motion: reduce)");
		let live = true;
		let target = 0, smoothed = 0, raf = 0;
		const animate = () => {
			smoothed += (target - smoothed) * (target > smoothed ? 0.22 : 0.07);
			el.style.setProperty("--bass", String(smoothed));
			target *= 0.985;
			raf = requestAnimationFrame(animate);
		};
		raf = requestAnimationFrame(animate);
		const off = listen<{ frequencies: number[] }>("audio-visualization", ({ payload }) => {
			if (!live || reduced.matches) return;
			const bass = payload.frequencies[0] ?? 0;
			target = Math.max(0, Math.min(1, (bass - 0.12) / 0.88));
		});
		return () => {
			live = false;
			cancelAnimationFrame(raf);
			el.style.removeProperty("--bass");
			off.then((f) => f()).catch(console.error);
		};
	}, [lit, beat]);
	const [viewport, setViewport] = useState(() => [innerWidth, innerHeight]);
	useEffect(() => {
		const resize = () => setViewport([innerWidth, innerHeight]);
		window.addEventListener("resize", resize);
		return () => window.removeEventListener("resize", resize);
	}, []);
	const [w, h] = viewport;
	const half = Math.min(w * 0.23, 76 * scale),
		depth = 26 * scale;
	const l = w / 2 - half,
		r = w / 2 + half;
	// The black notch and light share this exact curve, even on a scaled monitor.
	const dip = `M ${l - 8} 3 Q ${l} 3 ${l + 1} 11 Q ${l + 3} ${depth} ${l + 16} ${depth} H ${r - 16} Q ${r - 3} ${depth} ${r - 1} 11 Q ${r} 3 ${r + 8} 3`;
	const perimeter =
		dip +
		` H ${w - 12} Q ${w - 3} 3 ${w - 3} 12 V ${h - 12} Q ${w - 3} ${h - 3} ${w - 12} ${h - 3} H 12 Q 3 ${h - 3} 3 ${h - 12} V 12 Q 3 3 12 3 Z`;
	return (
		<svg ref={frame} className="album-frame" aria-hidden="true" viewBox={`0 0 ${w} ${h}`}>
			<defs>
				<linearGradient id="album-spectrum">
					<stop stopColor="var(--a)" />
					<stop offset=".5" stopColor="white" />
					<stop offset="1" stopColor="var(--b)" />
				</linearGradient>
			</defs>
			<path d={dip + ` V 0 H ${l - 8} Z`} fill="#08080b" />
			{lit && (
				<g fill="none" strokeLinecap="round" className="edge-waves">
					<path d={perimeter} stroke="var(--edge-color)" strokeWidth="1" opacity=".2" />
					{/* All passes share a moving leading edge; progressively shorter dashes
					 * build the colored wake, bright crest and fine white tip. */}
					{[
						{ length: 38, width: 22, color: "var(--edge-color)", cls: "wave-aura" },
						{ length: 24, width: 9, color: "var(--edge-color)", cls: "wave-tail" },
						{ length: 12, width: 3, color: "var(--edge-color)", cls: "wave-body" },
						{ length: 4, width: 2.2, color: "white", cls: "wave-tip" }
					].map(({ length, width, color, cls }) => (
						<path
							key={cls}
							className={"edge-run " + cls}
							d={perimeter}
							pathLength="100"
							stroke={color}
							strokeWidth={width}
							strokeDasharray={length + " " + (100 - length)}
							style={
								{
									"--wake": length + "px",
									"--wake-end": length - 100 + "px"
								} as React.CSSProperties
							}
						/>
					))}
				</g>
			)}
		</svg>
	);
}
