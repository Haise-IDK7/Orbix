import { useEffect, useRef, useState, type CSSProperties } from "react";
import { invoke } from "@tauri-apps/api/core";
import { playbackPosition, type Playback } from "./playback";

const time = (ms: number) => {
	const seconds = Math.floor(Math.max(0, ms) / 1000);
	return Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");
};
export function SeekBar({
	media,
	seek
}: {
	media: Playback & { seek_enabled: boolean };
	seek?: (ms: number) => void;
}) {
	const [position, setPosition] = useState(() => playbackPosition(media));
	const [error, setError] = useState("");
	const dragging = useRef(false);
	const pending = useRef<{ sentAt: number; anchor: number } | null>(null);
	const latest = useRef(media);
	latest.current = media;
	useEffect(() => {
		const tick = () => {
			if (dragging.current) return;
			const p = pending.current;
			if (p && p.anchor === media.position_updated_at && Date.now() - p.sentAt < 1200) return;
			pending.current = null;
			setPosition(playbackPosition(media));
		};
		tick();
		const timer = setInterval(tick, 100);
		return () => clearInterval(timer);
	}, [media.position_ms, media.position_updated_at, media.duration_ms, media.is_playing]);
	const commit = async (value: number) => {
		const target = Math.min(media.duration_ms, Math.max(0, value));
		dragging.current = false;
		setError("");
		pending.current = { sentAt: Date.now(), anchor: media.position_updated_at };
		try {
			if (seek) seek(target);
			else await invoke("media_seek", { positionMs: target });
		} catch {
			pending.current = null;
			setPosition(playbackPosition(latest.current));
			setError("Couldn't seek. Try again.");
		}
	};
	const enabled = media.seek_enabled && media.duration_ms > 0;
	return (
		<div className="room-seek">
			<input
				type="range"
				aria-label="Playback position"
				title={enabled ? "Seek in song" : "This player doesn't support seeking"}
				aria-valuetext={time(position) + " / " + time(media.duration_ms)}
				min="0"
				max={Math.max(1, media.duration_ms)}
				step="100"
				disabled={!enabled}
				value={Math.min(position, media.duration_ms || 1)}
				style={
					{ "--progress": (100 * position) / Math.max(1, media.duration_ms) + "%" } as CSSProperties
				}
				onPointerDown={(e) => {
					dragging.current = true;
					e.currentTarget.setPointerCapture(e.pointerId);
				}}
				onChange={(e) => {
					dragging.current = true;
					setPosition(Number(e.target.value));
				}}
				onPointerUp={(e) => {
					if (dragging.current) void commit(Number(e.currentTarget.value));
				}}
				onPointerCancel={() => {
					dragging.current = false;
					setPosition(playbackPosition(media));
				}}
				onKeyDown={(e) => {
					if (
						[
							"ArrowLeft",
							"ArrowRight",
							"ArrowUp",
							"ArrowDown",
							"Home",
							"End",
							"PageUp",
							"PageDown"
						].includes(e.key)
					)
						dragging.current = true;
				}}
				onKeyUp={(e) => {
					if (dragging.current) void commit(Number(e.currentTarget.value));
				}}
				onBlur={(e) => {
					if (dragging.current) void commit(Number(e.currentTarget.value));
				}}
			/>
			<div className="room-seek-times">
				<span>{time(position)}</span>
				<span>{error || time(media.duration_ms)}</span>
			</div>
		</div>
	);
}
