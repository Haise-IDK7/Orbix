import { StrictMode, useEffect, useState, type CSSProperties } from "react";
import { createRoot } from "react-dom/client";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { ChevronDown, Disc3, Music2, Pause, Play, SkipBack, SkipForward, X } from "lucide-react";
import { useLyrics, useActiveLyricIndex } from "./hooks/useLyrics";
import { useStoredSetting } from "./hooks/useStoredSetting";
import { AlbumFrame, sampleCover } from "./components/music/AlbumFrame";
import { Constellation, Karaoke, Reading } from "./components/music/LyricScenes";
import { faces, scenes, useMusicPreferences } from "./components/music/preferences";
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
	const [trackKey, artist] = [media?.title || "", media?.artist || ""];
	useEffect(() => {
		const keydown = (e: KeyboardEvent) => {
			if (e.key === "Escape") close();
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
		</div>
	);
	const reading = p.scene === "reading";
	const size = Math.max(0.65, Math.min(2, Number(scale) || 1));
	return (
		<main
			className={`music-room scene-${p.scene} motion-${p.motion}`}
			data-playing={!!media?.is_playing}
			style={
				{
					"--a": colors?.[0] || "#b9abe1",
					"--b": colors?.[1] || "#91b3cb",
					"--blur": p.blur + "px",
					"--size": p.size / 100,
					"--face": faces[p.font],
					"--notch-depth": 26 * size + "px"
				} as CSSProperties
			}
		>
			<div className="room-backdrop" aria-hidden="true">
				{image && <img key={image} src={image} alt="" />}
			</div>
			<div className="room-shade" />
			<AlbumFrame lit={p.edge} scale={size} />
			<Clock />
			<nav className="room-tools" aria-label="Music Mode">
				<label className="room-select">
					<select
						aria-label="Lyric style"
						value={p.scene}
						onChange={(e) => p.setScene(e.target.value)}
					>
						{Object.entries(scenes).map(([id, label]) => (
							<option key={id} value={id}>
								{label}
							</option>
						))}
					</select>
					<ChevronDown size={13} />
				</label>
				<button aria-label="Close Music Mode" title="Close (Esc)" onClick={close}>
					<X size={18} />
				</button>
			</nav>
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
					) : reading ? (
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
					) : (
						<div className="room-phrase" key={index}>
							{p.scene === "constellation" && line?.text && (
								<Constellation line={line.text} index={index} />
							)}
							{p.scene === "cinema" && lyrics.lines[index - 1]?.text && (
								<div className="room-echo">{lyrics.lines[index - 1].text}</div>
							)}
							{!line?.text ? (
								<div className="room-rest" aria-label="Instrumental break">
									♪
								</div>
							) : p.scene === "karaoke" && media ? (
								<Karaoke
									line={line}
									clock={media}
									end={lyrics.lines[index + 1]?.timeMs ?? (media.duration_ms || line.timeMs + 4000)}
								/>
							) : (
								<div className="room-line">{line.text}</div>
							)}
							{p.scene === "karaoke" && (
								<div className="room-next">{lyrics.lines[index + 1]?.text}</div>
							)}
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
