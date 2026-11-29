import { useEffect, type RefObject } from "react";
import { listen } from "@tauri-apps/api/event";

/** Smooth the existing loopback bass signal without repainting the React tree. */
export function useMusicPulse(root: RefObject<HTMLElement | null>, enabled: boolean) {
	useEffect(() => {
		const el = root.current;
		if (!el) return;
		const reduced = matchMedia("(prefers-reduced-motion: reduce)");
		let live = true,
			target = 0,
			value = 0,
			lastSignal = 0,
			lastFrame = performance.now(),
			frame = 0;
		const subscription = enabled
			? listen<{ frequencies: number[] }>("audio-visualization", (e) => {
					if (!live) return;
					const bass = e.payload.frequencies[0] ?? 0;
					target = Number.isFinite(bass) ? Math.min(1, Math.max(0, (bass - 0.18) / 0.82)) : 0;
					lastSignal = performance.now();
				})
			: null;
		const tick = (now: number) => {
			const dt = Math.min(80, now - lastFrame);
			lastFrame = now;
			if (now - lastSignal > 400 || reduced.matches) target = 0;
			value += (target - value) * (1 - Math.exp(-dt / (target > value ? 85 : 260)));
			el.style.setProperty("--pulse", String(value));
			frame = requestAnimationFrame(tick);
		};
		if (enabled) frame = requestAnimationFrame(tick);
		return () => {
			live = false;
			cancelAnimationFrame(frame);
			el.style.removeProperty("--pulse");
			subscription?.then((off) => off()).catch(console.error);
		};
	}, [root, enabled]);
}
