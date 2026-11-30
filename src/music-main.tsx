import { StrictMode, useEffect, useState, useRef, useMemo, type CSSProperties } from "react";
import { createRoot } from "react-dom/client";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { Settings, Disc3, Music2, Pause, Play, SkipBack, SkipForward, X } from "lucide-react";
import { useLyrics, useActiveLyricIndex } from "./hooks/useLyrics";
import { useStoredSetting } from "./hooks/useStoredSetting";
import { AmbientBackdrop } from "./components/music/AmbientBackdrop";
import { SeekBar } from "./components/music/SeekBar";
import { useMusicPulse } from "./components/music/useMusicPulse";
import { useLyricsTranslation } from "./components/lyrics/useLyricsTranslation";
import { AlbumFrame, sampleCover } from "./components/music/AlbumFrame";
import { WordScene } from "./components/music/WordScene";
import { MusicControls } from "./components/music/MusicControls";
import { Reading } from "./components/music/LyricScenes";
import { clockFaces, faces, useMusicPreferences } from "./components/music/preferences";
import "@fontsource-variable/outfit";
import "@fontsource-variable/sora";
import "@fontsource-variable/unbounded";
import "@fontsource-variable/space-grotesk";
import "@fontsource-variable/inter";
import "@fontsource-variable/oswald";
import "@fontsource-variable/playfair-display";
import "./components/music/MusicRoom.css";

interface Media {
	title: string;
	artist: string;
	artwork?: string[];
	has_media: boolean;
	is_playing: boolean;
	duration_ms: number;
	position_ms: number;
	position_updated_at: number;
	seek_enabled: boolean;
}

function Clock() {
	const [now, setNow] = useState(() => new Date());
	const [format] = useStoredSetting("bloom-time-format-24h", "false");
	useEffect(() => {
		const id = setInterval(() => setNow(new Date()), 1000);
		return () => clearInterval(id);
	}, []);
	return (
		<header className="room-clock">
			<div>
				{now.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" })}
			</div>
			<time>
				{now.toLocaleTimeString(undefined, {
					hour: "2-digit",
					minute: "2-digit",
					hour12: format !== "true"
				})}
			</time>
		</header>
	);
}

function useMedia() {
	const [media, setMedia] = useState<Media | null>(null);
	useEffect(() => {
		let live = true,
			received = false;
		const subscription = listen<Media>("media-update", (e) => {
			if (live) {
				received = true;
				setMedia(e.payload);
			}
		});
		subscription
			.then(async () => {
				if (!live) return;
				const snapshot = await invoke<Media | null>("get_media_snapshot");
				if (live && !received) setMedia(snapshot);
			})
			.catch(console.error);
		return () => {
			live = false;
			subscription.then((off) => off()).catch(console.error);
		};
	}, []);
	return media?.has_media ? media : null;
}

const statusMessage = {
	idle: "Play a song to see its artwork and lyrics",
	loading: "Finding lyrics…",
	notfound: "Lyrics unavailable for this track",
	instrumental: "Instrumental",
	error: "Lyrics couldn’t load. Check your connection."
};
const close = () => getCurrentWindow().close().catch(console.error);
const control = (cmd: string) => invoke(cmd).catch(console.error);

function MusicRoom() {
	const p = useMusicPreferences();
	const panel = useRef<HTMLDialogElement>(null);
	const root = useRef<HTMLElement>(null);
	const [scale] = useStoredSetting("bloom-notch-scale", localStorage.getItem("bloom-scale") || "1");
	const media = useMedia();
	useMusicPulse(root, p.beat && !!media?.is_playing);
	const art = media?.artwork?.[0];
	const [palette, setPalette] = useState<{ art: string; colors: string[] }>();
	const [broken, setBroken] = useState("");
	const colors = palette?.art === art ? palette?.colors : undefined;
	const image = art && art !== broken ? art : undefined;
	const lyrics = useLyrics(
		!!media,
		media?.title ?? "",
		media?.artist ?? "",
		media?.duration_ms ?? 0
	);
	const index = useActiveLyricIndex(lyrics.lines, {
		positionMs: (media?.position_ms ?? 0) + p.offset,
		updatedAt: media?.position_updated_at ?? 0,
		isPlaying: !!media?.is_playing
	});
	const sourceLines = useMemo(
		() =>
			lyrics.status === "synced"
				? lyrics.lines.map((l) => l.text)
				: lyrics.status === "plain"
					? lyrics.plainText.split(/\r?\n/)
					: [],
		[lyrics]
	);
	const [onDevice] = useStoredSetting("bloom-translate-on-device", "false");
	const translation = useLyricsTranslation(
		sourceLines,
		p.translate && p.scene === "karaoke",
		p.language,
		onDevice === "true"
	);
	const translated = p.translate && translation.status === "ready" ? translation.lines : undefined;
	const translationMessage =
		!p.translate || p.scene !== "karaoke"
			? ""
			: translation.status === "loading"
				? "Translating…"
				: translation.status === "error"
					? "Translation unavailable. Turn it off and on to retry."
					: translation.status === "same"
						? "Already in the selected language."
						: "";
	const line = lyrics.lines[index];
	const [trackKey, artist] = [media?.title || "", media?.artist || ""];
	useEffect(() => {
		const keydown = (e: KeyboardEvent) => {
			if (e.key === "Escape" && !panel.current?.open) close();
		};
		window.addEventListener("keydown", keydown);
		return () => window.removeEventListener("keydown", keydown);
	}, []);
	const cover = image ? (
		<img
			className="room-cover"
			src={image}
			alt="Album cover"
			onError={() => setBroken(image)}
			onLoad={(e) => setPalette({ art: image, colors: sampleCover(e.currentTarget) })}
		/>
	) : (
		<div className="room-cover room-cover-empty">
			<Disc3 aria-hidden="true" />
		</div>
	);
	const byline = (
		<div className="room-byline">
			<strong>{trackKey || "Orbix Music"}</strong>
			{artist && <span>{artist}</span>}
			{media && <SeekBar key={trackKey + "\u001f" + artist} media={media} />}
		</div>
	);
	const reading = p.scene === "reading";
	const size = Math.max(0.65, Math.min(2, Number(scale) || 1));
	return (
		<main
			ref={root}
			className={`music-room scene-${p.scene} motion-${p.motion}`}
			data-playing={!!media?.is_playing}
			data-ambient-motion={p.ambientMotion}
            data-transition={p.transition}
            data-clock={p.clock}
			data-glass={p.glass}
			data-record={p.record}
			style={
				{
					"--edge-color":
						p.edgeTint === "album" ? "var(--a)" : p.edgeTint === "custom" ? p.edgeColor : "#ffffff",
					"--a": colors?.[0] || "#b9abe1",
					"--b": colors?.[1] || "#91b3cb",
					"--blur": p.blur + "px",
					"--accent":
						p.tint === "custom"
							? p.color
							: p.tint === "white"
								? "#fff9ec"
								: "color-mix(in srgb,var(--a) 65%,white)",
					"--lap": p.lap + "s",
					"--glow": p.glow / 100,
					"--clock-face": p.clock === "hidden" ? faces.modern : clockFaces[p.clock],
					"--clock-size": p.clockSize / 100,
					"--card-opacity": p.opacity / 100,
					"--player-size": p.playerSize / 100,
					"--size": p.size / 100,
					"--face": faces[p.font],
					"--notch-depth": 26 * size + "px"
				} as CSSProperties
			}
		>
			<AmbientBackdrop image={image} mode={p.motion} />
			<div className="room-shade" />
			<AlbumFrame lit={p.edge} scale={size} lap={p.lap} />
			<Clock />
			<nav className="room-tools" aria-label="Music Mode">
				<button
					className="music-gear"
					aria-label="Music settings"
					title="Music settings"
					onClick={() => panel.current?.showModal()}
				>
					<Settings size={19} />
				</button>
			</nav>
			<dialog
				ref={panel}
				className="room-panel"
				aria-labelledby="music-panel-title"
				onClick={(e) => {
					if (
						e.target === panel.current &&
						e.clientX < e.currentTarget.getBoundingClientRect().left
					)
						panel.current?.close();
				}}
			>
				<header>
					<h2 id="music-panel-title">Music settings</h2>
					<button aria-label="Close customization" onClick={() => panel.current?.close()}>
						<X size={16} />
					</button>
				</header>
				<MusicControls p={p} />
				<button className="room-exit" onClick={close}>
					Exit Music Mode
				</button>
			</dialog>
			<div className="room-stage">
				{reading && (
					<aside className="room-record">
						{cover}
						{byline}
					</aside>
				)}
				<section key={trackKey + "\u001F" + artist} className="room-lyrics" aria-label="Lyrics">
					{lyrics.status === "plain" ? (
						<div className="room-plain" tabIndex={0}>
							<small>Unsynced lyrics</small>
							{lyrics.plainText.split(/\r?\n/).map((text, i) => (
								<div key={i}>
									{text}
									{translated?.[i] && <div className="karaoke-translation">{translated[i]}</div>}
								</div>
							))}
						</div>
					) : lyrics.status !== "synced" ? (
						<div role="status" className="room-status">
							<Music2 size={28} />
							{statusMessage[lyrics.status]}
						</div>
					) : p.scene === "reading" ? (
						<Reading
							lines={lyrics.lines}
							index={index}
							size={p.size}
							font={p.font}
							seek={
								media?.seek_enabled
									? (ms) => invoke("media_seek", { positionMs: ms }).catch(console.error)
									: undefined
							}
						/>
					) : !line?.text || !media ? (
						<div className="room-rest" aria-label="Instrumental break">
							♪
						</div>
					) : p.scene === "cinema" ? (
						<div className="room-phrase" key={index}>
							{lyrics.lines[index - 1]?.text && (
								<div className="room-echo">{lyrics.lines[index - 1].text}</div>
							)}
							<div className="room-line">{line.text}</div>
						</div>
					) : (
						<WordScene
							key={p.scene}
							scene={p.scene}
                            transition={p.transition}
							lines={lyrics.lines}
							index={index}
							media={{ ...media, position_ms: media.position_ms + p.offset }}
							translated={translated}
						/>
					)}
					{translationMessage && (
						<div className="translation-status" role="status">
							{translationMessage}
						</div>
					)}
				</section>
			</div>
			<footer className="room-footer">
				{!reading && (
					<div className="room-mini">
						{cover}
						{byline}
					</div>
				)}
				<div className="room-transport">
					<button
						disabled={!media}
						title="Previous track"
						aria-label="Previous track"
						onClick={() => control("media_previous")}
					>
						<SkipBack size={17} />
					</button>
					<button
						disabled={!media}
						title={media?.is_playing ? "Pause" : "Play"}
						aria-label={media?.is_playing ? "Pause" : "Play"}
						onClick={() => control("media_play_pause")}
					>
						{media?.is_playing ? <Pause /> : <Play />}
					</button>
					<button
						disabled={!media}
						title="Next track"
						aria-label="Next track"
						onClick={() => control("media_next")}
					>
						<SkipForward size={17} />
					</button>
				</div>
			</footer>
		</main>
	);
}
createRoot(document.getElementById("root")!).render(
	<StrictMode>
		<MusicRoom />
	</StrictMode>
);
