import { useEffect, useState } from "react";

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

export function AlbumFrame({ lit, scale }: { lit: boolean; scale: number }) {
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
		<svg className="album-frame" aria-hidden="true" viewBox={`0 0 ${w} ${h}`}>
			<defs>
				<linearGradient id="album-spectrum">
					<stop stopColor="var(--a)" />
					<stop offset=".5" stopColor="white" />
					<stop offset="1" stopColor="var(--b)" />
				</linearGradient>
			</defs>
			<path d={dip + ` V 0 H ${l - 8} Z`} fill="#08080b" />
			{lit && (
				<g fill="none" stroke="url(#album-spectrum)">
					<path className="edge-halo" d={perimeter} strokeWidth="6" />
					<path d={perimeter} strokeWidth="1.5" opacity=".72" />
					<path
						className="edge-run"
						d={perimeter}
						pathLength="100"
						strokeDasharray="10 90"
						strokeLinecap="round"
						strokeWidth="2.8"
					/>
				</g>
			)}
		</svg>
	);
}
