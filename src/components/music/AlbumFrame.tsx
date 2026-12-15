import { useEffect, useState, useRef } from "react";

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

export function AlbumFrame({
	lit,
	scale,
	lap,
	style = "wave",
	playing = true
}: {
	lit: boolean;
	scale: number;
	lap: number;
	style?: string;
	playing?: boolean;
}) {
	const svg = useRef<SVGSVGElement>(null);
	useEffect(() => {
		const el = svg.current;
		if (!el) return;
		if (playing) el.unpauseAnimations();
		else el.pauseAnimations();
	}, [playing, style, lit]);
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
		<svg
			ref={svg}
			className="album-frame"
			data-border={style}
			aria-hidden="true"
			viewBox={`0 0 ${w} ${h}`}
		>
			<path d={dip + ` V 0 H ${l - 8} Z`} fill="#08080b" />
			{lit && (
				<g className="album-wave" fill="none" strokeLinecap="round" opacity="var(--glow)">
					<path
						d={perimeter}
						stroke="var(--edge-color)"
						strokeWidth="1"
						opacity={style === "outline" ? 1 : 0.25}
					/>
					{style === "outline" && (
						<path d={perimeter} stroke="var(--edge-color)" strokeWidth="7" opacity=".17" />
					)}
					{style === "dots" && (
						<path d={perimeter} stroke="var(--edge-color)" strokeWidth="3" strokeDasharray="1 18">
							<animate
								attributeName="stroke-dashoffset"
								values="0;-190"
								dur={lap + "s"}
								repeatCount="indefinite"
							/>
						</path>
					)}
					{style !== "outline" && style !== "dots" && (
						<>
							{[
								{ width: 12, length: 32, color: "var(--edge-color)", alpha: 0.25 },
								{ width: 5, length: 20, color: "var(--edge-color)", alpha: 0.78 },
								{ width: 2, length: 10, color: "white", alpha: 1 }
							].map(({ width, length: base, color, alpha }) => {
								const length = base * (style === "comet" ? 0.24 : style === "twin" ? 0.58 : 1);
								return (
									<path
										key={width}
										d={perimeter}
										pathLength="100"
										stroke={color}
										opacity={alpha}
										strokeWidth={width}
										strokeDasharray={length + " " + (100 - length)}
									>
										<animate
											attributeName="stroke-dasharray"
											values={`${length} ${100 - length};${length * 1.45} ${100 - length * 1.45};${length} ${100 - length}`}
											dur={lap + "s"}
											repeatCount="indefinite"
										/>
										<animate
											attributeName="stroke-dashoffset"
											values={`${length};${length * 1.45 - 50};${length - 100}`}
											dur={lap + "s"}
											repeatCount="indefinite"
										/>
									</path>
								);
							})}
							{style === "twin" &&
								[8, 2].map((width) => (
									<path
										key={width}
										d={perimeter}
										stroke={width === 2 ? "white" : "var(--edge-color)"}
										opacity={width === 2 ? 1 : 0.65}
										strokeWidth={width}
										pathLength="100"
										strokeDasharray="12 88"
									>
										<animate
											attributeName="stroke-dashoffset"
											values="-38;-138"
											dur={lap + "s"}
											repeatCount="indefinite"
										/>
									</path>
								))}
							<defs>
								<radialGradient id="orbix-crest">
									<stop stopColor="white" />
									<stop offset=".25" stopColor="var(--edge-color)" stopOpacity=".85" />
									<stop offset="1" stopColor="var(--edge-color)" stopOpacity="0" />
								</radialGradient>
							</defs>
							<g className="edge-crest">
								<animateMotion
									path={perimeter}
									dur={lap + "s"}
									rotate="auto"
									repeatCount="indefinite"
								/>
								<ellipse
									rx={Math.min(w, h) * (style === "comet" ? 0.055 : 0.15)}
									ry="17"
									fill="url(#orbix-crest)"
								/>
							</g>
						</>
					)}
				</g>
			)}
		</svg>
	);
}
