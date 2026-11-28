import { StrictMode, useEffect, useState, useRef, type CSSProperties } from "react";
import { createRoot } from "react-dom/client";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { getCurrentWindow } from "@tauri-apps/api/window";
import {
	Disc3,
	Music2,
	Pause,
	Play,
	SkipBack,
	SkipForward,
	Settings,
	X
} from "lucide-react";
import { useLyrics, useActiveLyricIndex } from "./hooks/useLyrics";
import { useStoredSetting } from "./hooks/useStoredSetting";
import { AlbumFrame, sampleCover } from "./components/music/AlbumFrame";
import { WordScene } from "./components/music/WordScene";
import { MusicControls } from "./components/music/MusicControls";
import { Reading } from "./components/music/LyricScenes";
import { clockFaces, faces, useMusicPreferences } from "./components/music/preferences";
import "@fontsource-variable/inter";
import "@fontsource-variable/oswald";
import "@fontsource-variable/playfair-display";
import "./components/music/MusicRoom.css";
import { useLyricsTranslation } from "./components/lyrics/useLyricsTranslation";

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

function SeekBar({ media }: { media: Media }) {
	const [position, setPosition] = useState(media.position_ms);
	const [draft, setDraft] = useState<number | null>(null);
	useEffect(() => {
		const tick = () => setPosition(Math.min(media.duration_ms, Math.max(0, media.position_ms + (media.is_playing && media.position_updated_at > 0 ? Math.max(0, Date.now() - media.position_updated_at) : 0))));
		tick();
		const timer = window.setInterval(tick, 100);
		return () => window.clearInterval(timer);
	}, [media.position_ms, media.position_updated_at, media.is_playing, media.duration_ms]);
	const seek = (ms: number) => {
		setDraft(null);
		setPosition(ms);
		invoke("media_seek", { positionMs: ms }).catch(console.error);
	};
	const time = (ms: number) => Math.floor(ms / 60000) + ":" + String(Math.floor(ms / 1000) % 60).padStart(2, "0");
	const value = draft ?? position;
	return <div className="room-seek">
		<input type="range" aria-label="Playback position" min={0} max={Math.max(1, media.duration_ms)} step={100} value={value}
			disabled={!media.seek_enabled || media.duration_ms <= 0}
			onChange={e => setDraft(Number(e.target.value))}
			onPointerUp={e => seek(Number(e.currentTarget.value))}
			onPointerCancel={() => setDraft(null)}
			onKeyUp={e => { if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End", "PageUp", "PageDown"].includes(e.key)) seek(Number(e.currentTarget.value)); }}
			onBlur={() => { if (draft !== null) seek(draft); }}
		/>
		<div><span>{time(value)}</span><span>{time(media.duration_ms)}</span></div>
	</div>;
}
function MusicRoom() {
	const p = useMusicPreferences();
	const panel = useRef<HTMLDialogElement>(null);
	const [scale] = useStoredSetting("bloom-notch-scale", localStorage.getItem("bloom-scale") || "1");
	const media = useMedia();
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
		positionMs: media?.position_ms ?? 0,
		updatedAt: media?.position_updated_at ?? 0,
		isPlaying: !!media?.is_playing
	});
	const line = lyrics.lines[index];
	const translation = useLyricsTranslation(lyrics.lines.map(l => l.text), p.scene === "karaoke" && p.translation && lyrics.status === "synced", p.language);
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
			{media && <SeekBar key={trackKey + artist} media={media} />}
		</div>
	);
	const reading = p.scene === "reading";
	const size = Math.max(0.65, Math.min(2, Number(scale) || 1));
	return (
		<main
			className={`music-room scene-${p.scene} motion-${p.motion}`}
			data-playing={!!media?.is_playing}
			data-clock={p.clock}
			data-glass={p.glass}
			data-record={p.record}
			style={
				{
					"--a": colors?.[0] || "#b9abe1",
					"--b": colors?.[1] || "#91b3cb",
					"--blur": p.blur + "px",
					"--accent":
						p.tint === "custom"
							? p.color
							: p.tint === "white"
								? "#fff9ec"
								: "color-mix(in srgb,var(--a) 65%,white)",
					"--edge-color": p.edgeTint === "custom" ? p.edgeColor : p.edgeTint === "album" ? "var(--a)" : "#ffffff",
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
			<div className="room-backdrop" aria-hidden="true">
				{image && <img key={image} src={image} alt="" />}
				{p.motion === "liquid" && image && (
					<div className="liquid-overlay">
						<img src={image} alt="" />
					</div>
				)}
				{(p.motion === "aurora" || p.motion === "liquid") && <div className="album-ribbons" />}
			</div>
			<div className="room-shade" />
			<AlbumFrame lit={p.edge} scale={size} beat={p.beat && !!media?.is_playing} />
			<Clock />
			<nav className="room-tools" aria-label="Music Mode">
				<button
					aria-label="Customize Music Mode"
					title="Customize"
					onClick={() => panel.current?.showModal()}
				>
					<Settings size={18} />
				</button>
				<button aria-label="Close Music Mode" title="Close (Esc)" onClick={close}>
					<X size={18} />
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
							{lyrics.plainText}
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
						<WordScene scene={p.scene} lines={lyrics.lines} index={index} media={media}
							translation={translation.status === "ready" ? translation.lines[index] : translation.status === "loading" ? "Translating…" : translation.status === "error" ? "Translation unavailable" : undefined} />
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
