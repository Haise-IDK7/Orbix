import { useEffect, useRef } from "react";

// Displace a small, downsampled color field. The full-resolution artwork
// stays on its own compositor layer, clear of the animated blur.
export function FluidLayer({
	image,
	playing,
	speed
}: {
	image: string;
	playing: boolean;
	speed: number;
}) {
	const canvas = useRef<HTMLCanvasElement>(null);
	const phase = useRef(0);
	useEffect(() => {
		const ctx = canvas.current?.getContext("2d", { willReadFrequently: true });
		if (!ctx) return;
		let live = true,
			frame = 0,
			last = 0;
		const img = new Image();
		img.onload = () => {
			if (!live) return;
			const n = 48;
			ctx.drawImage(img, 0, 0, n, n);
			const source = ctx.getImageData(0, 0, n, n).data;
			const field = ctx.createImageData(n, n);
			const offset = new Float32Array(n);
			const tick = (now: number) => {
				if (playing) frame = requestAnimationFrame(tick);
				if (last && now - last < 32) return;
				if (last) phase.current += (Math.min(now - last, 100) * speed) / 100000;
				last = now;
				const t = phase.current;
				for (let x = 0; x < n; x++) offset[x] = 6 * Math.sin(t * 0.82 + x * 0.145);
				for (let y = 0; y < n; y++) {
					const shift = 6 * Math.cos(y * 0.157 - t * 0.72);
					for (let x = 0; x < n; x++) {
						const u = Math.min(n - 2, Math.max(0, x + shift)),
							v = Math.min(n - 2, Math.max(0, y + offset[x]));
						const index = (Math.floor(v) * n + Math.floor(u)) * 4,
							out = (y * n + x) * 4;
						const a = u % 1,
							b = v % 1;
						for (let k = 0; k < 3; k++) {
							const i = index + k,
								j = i + 4 * n;
							field.data[out + k] =
								(source[i] * (1 - a) + source[i + 4] * a) * (1 - b) +
								(source[j] * (1 - a) + source[j + 4] * a) * b;
						}
						field.data[out + 3] = 255;
					}
				}
				ctx.putImageData(field, 0, 0);
			};
			tick(performance.now());
		};
		img.src = image;
		return () => {
			live = false;
			img.onload = null;
			cancelAnimationFrame(frame);
		};
	}, [image, playing, speed]);
	return <canvas className="fluid-layer" ref={canvas} width={48} height={48} />;
}
