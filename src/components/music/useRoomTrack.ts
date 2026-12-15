import { useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { useLyrics, type LyricsState } from "../../hooks/useLyrics";
import type { Playback } from "./playback";
import demoText from "../../../native/demo.lrc?raw";

export interface Track extends Playback {
	title: string;
	artist: string;
	artwork?: string[];
	seek_enabled: boolean;
	has_media: boolean;
}
interface Score {
	lines: { text: string; start: number; first: number; count: number }[];
	words: { text: string; start: number; end: number }[];
	estimated: boolean;
}
type RoomScore = LyricsState & { source?: string; estimated?: boolean };
const empty: RoomScore = { status: "idle", lines: [], plainText: "" };
export function fromScore(score: Score, source: string): RoomScore {
	const lines = score.lines.map((line) => ({
		timeMs: line.start,
		text: line.text,
		words: score.words
			.slice(line.first, line.first + line.count)
			.map((w) => ({ text: w.text, timeMs: w.start, endMs: w.end }))
	}));
	return { status: "synced", lines, plainText: "", source, estimated: score.estimated };
}

export function useRoomTrack(media: Track | null, hd: boolean, demo: boolean) {
	const title = media?.title ?? "",
		artist = media?.artist ?? "";
	const key = JSON.stringify([title, artist, demo]);
	const duration = useRef(0);
	duration.current = Math.round(media?.duration_ms || 0);
	const [result, setResult] = useState<{ key: string; lyrics?: RoomScore; fallback?: boolean }>();
	const [local, setLocal] = useState<{ key: string; lyrics: RoomScore }>();
	const [cover, setCover] = useState<{ key: string; url: string }>();
	const [error, setError] = useState("");
	const serial = useRef(0);
	const fallback = useLyrics(
		result?.key === key && !!result.fallback && !local,
		title,
		artist,
		duration.current
	);
	useEffect(() => {
		setLocal(undefined);
		setError("");
		setResult(undefined);
		if (!title) return;
		let live = true;
		const timer = window.setTimeout(
			async () => {
				try {
					const durationMs = duration.current;
					const { score, source } = demo
						? {
								score: await invoke<Score>("room_local_score", { lrc: demoText, durationMs }),
								source: "Demo"
							}
						: await invoke<{ score: Score; source: string }>("room_score", {
								title,
								artist,
								durationMs
							});
					if (!score.lines.length) throw Error("Empty lyrics");
					if (live) setResult({ key, lyrics: fromScore(score, source) });
				} catch {
					if (live)
						setResult(
							demo ? { key, lyrics: { ...empty, status: "error" } } : { key, fallback: true }
						);
				}
			},
			demo ? 0 : 350
		);
		return () => {
			live = false;
			serial.current++;
			clearTimeout(timer);
		};
	}, [title, artist, key, demo]);
	useEffect(() => {
		if (!hd || !title || demo) return;
		let live = true;
		let url = "";
		const timer = window.setTimeout(async () => {
			try {
				const raw = await invoke<ArrayBuffer>("room_art", {
					title,
					artist,
					durationMs: duration.current
				});
				if (!live || !raw.byteLength) return;
				url = URL.createObjectURL(new Blob([raw], { type: "image/jpeg" }));
				const img = new Image();
				img.src = url;
				await img.decode();
				if (live && img.naturalWidth >= 800 && img.naturalHeight >= 800) setCover({ key, url });
			} catch {
				/* Windows artwork remains available when a catalog misses. */
			}
		}, 400);
		return () => {
			live = false;
			clearTimeout(timer);
			if (url) URL.revokeObjectURL(url);
			setCover(undefined);
		};
	}, [hd, title, artist, key, demo]);
	const importLrc = async (file: File) => {
		const id = ++serial.current;
		try {
			if (file.size > 512 * 1024) throw Error();
			const score = await invoke<Score>("room_local_score", {
				lrc: await file.text(),
				durationMs: duration.current
			});
			if (!score.lines.length) throw Error();
			if (id === serial.current) {
				setLocal({ key, lyrics: fromScore(score, "LRC local") });
				setError("");
			}
		} catch {
			if (id === serial.current) setError("Elige un archivo LRC sincronizado de hasta 512 KB.");
		}
	};
	const lyrics: RoomScore =
		local?.key === key
			? local.lyrics
			: !title
				? empty
				: result?.key !== key
					? { ...empty, status: "loading" }
					: (result.lyrics ?? fallback);
	return {
		lyrics,
		importLrc,
		error,
		clearLocal: () => {
			serial.current++;
			setLocal(undefined);
			setError("");
		},
		hdArt: hd && cover?.key === key ? cover.url : undefined
	};
}
