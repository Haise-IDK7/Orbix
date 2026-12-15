import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";

export function RoomStats() {
	const [fps, setFps] = useState(0);
	const [ram, setRam] = useState<number>();
	useEffect(() => {
		let frame = 0,
			count = 0,
			start = performance.now(),
			live = true;
		const sample = () => {
			invoke<{ orbix_mb: number }>("get_memory_report")
				.then((r) => {
					if (live) setRam(r.orbix_mb);
				})
				.catch(() => {});
		};
		const draw = (now: number) => {
			count++;
			if (now - start >= 1000) {
				setFps(Math.round((1000 * count) / (now - start)));
				count = 0;
				start = now;
			}
			frame = requestAnimationFrame(draw);
		};
		frame = requestAnimationFrame(draw);
		sample();
		const id = setInterval(sample, 4000);
		return () => {
			live = false;
			cancelAnimationFrame(frame);
			clearInterval(id);
		};
	}, []);
	return (
		<output className="room-stats">
			{fps || "…"} FPS {ram !== undefined && " · Orbix " + ram + " MB"}
		</output>
	);
}
