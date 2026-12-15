import {
	StrictMode,
	useEffect,
	useState,
	useRef,
	useMemo,
	useCallback,
	type CSSProperties
} from "react";
import { createRoot } from "react-dom/client";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { getCurrentWindow } from "@tauri-apps/api/window";
import {
	Minimize2,
	Maximize2,
	Settings,
	Disc3,
	Music2,
	Pause,
	Play,
	SkipBack,
	SkipForward,
	X
} from "lucide-react";
import { useRoomTrack, type Track as Media } from "./components/music/useRoomTrack";
import { playbackPosition, useWordIndex } from "./components/music/playback";
import { RoomStats } from "./components/music/RoomStats";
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
import "./components/music/RoomEffects.css";

const demoEs = [
	"Luces en el agua",
	"Sigue el sonido",
	"Nos movemos a cámara lenta",
	"Dando vueltas sin parar",
	"La ciudad respira",
	"Bajo un cielo violeta",
	"Aférrate a este instante",
	"Antes de que se escape"
];
function demoTrack(): Media {
	return {
		title: "Slow Motion",
		artist: "Orbix · Demo visual",
		duration_ms: 29000,
		position_ms: 0,
		position_updated_at: Date.now(),
		is_playing: true,
		seek_enabled: true,
		has_media: true,
		artwork: ["/orbix-demo.svg"]
	};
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
	idle: "Reproduce una canción o pulsa D para probar la demo",
	loading: "Buscando letras…",
	notfound: "Lyrics unavailable for this track",
	instrumental: "Instrumental",
	error: "Lyrics couldn’t load. Check your connection."
};
const close = () => getCurrentWindow().close().catch(console.error);

function MusicRoom() {
	const p = useMusicPreferences();
	const panel = useRef<HTMLDialogElement>(null);
	const root = useRef<HTMLElement>(null);
	const [scale] = useStoredSetting("bloom-notch-scale", localStorage.getItem("bloom-scale") || "1");
	const live = useMedia();
	const [preview, setPreview] = useState<Media | null>(null);
	const [stats, setStats] = useState(false);
	const [compact, setCompact] = useState(false);
	const demo = !!preview;
	const media = preview ?? live;
	const toggleDemo = useCallback(() => setPreview((old) => (old ? null : demoTrack())), []);
	const toggleCompact = useCallback(async () => {
		try {
			await invoke("room_compact", { compact: !compact });
			setCompact(!compact);
		} catch (err) {
			console.error(err);
		}
	}, [compact]);
	const seek = useCallback(
		(target: number) => {
			if (demo)
				setPreview((old) =>
					old ? { ...old, position_ms: target, position_updated_at: Date.now() } : null
				);
			else invoke("media_seek", { positionMs: target }).catch(console.error);
		},
		[demo]
	);
	useEffect(() => {
		if (!preview?.is_playing) return;
		const id = setTimeout(
			() => seek(0),
			Math.max(1, preview.duration_ms - playbackPosition(preview))
		);
		return () => clearTimeout(id);
	}, [preview, seek]);
	const control = useCallback(
		(cmd: string) => {
			if (!demo) {
				invoke(cmd).catch(console.error);
				return;
			}
			setPreview((old) =>
				old
					? {
							...old,
							is_playing: cmd === "media_play_pause" ? !old.is_playing : old.is_playing,
							position_ms:
								cmd === "media_play_pause"
									? playbackPosition(old)
									: Math.min(
											28900,
											Math.max(0, playbackPosition(old) + (cmd === "media_next" ? 4000 : -4000))
										),
							position_updated_at: Date.now()
						}
					: null
			);
		},
		[demo]
	);
	useMusicPulse(root, p.beat && !!media?.is_playing && !demo && !compact);
	const { lyrics, hdArt, importLrc, clearLocal, error } = useRoomTrack(media, p.hd, demo);
	const art = hdArt ?? media?.artwork?.[0];
	const [palette, setPalette] = useState<{ art: string; colors: string[] }>();
	const [broken, setBroken] = useState("");
	const colors = palette?.art === art ? palette?.colors : undefined;
	const image = art && art !== broken ? art : undefined;
	const playback = {
		position_ms: (media?.position_ms ?? 0) + p.offset,
		position_updated_at: media?.position_updated_at ?? 0,
		is_playing: !!media?.is_playing,
		duration_ms: media?.duration_ms ?? 0
	};
	const index = useWordIndex(lyrics.lines, playback);
	const builtIn = demo && lyrics.source === "Demo" && p.language === "es";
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
		p.translate && !builtIn,
		p.language,
		onDevice === "true"
	);
	const translated = !p.translate
		? undefined
		: builtIn
			? demoEs
			: translation.status === "ready"
				? translation.lines
				: undefined;
	const translationMessage =
		!p.translate || builtIn
			? ""
			: translation.status === "loading"
				? "Traduciendo…"
				: translation.status === "error"
					? "Traducción no disponible. Desactívala y vuelve a activarla para reintentar."
					: translation.status === "same"
						? "La letra ya está en el idioma seleccionado."
						: "";
	const line = lyrics.lines[index];
	const [trackKey, artist] = [media?.title || "", media?.artist || ""];
	useEffect(() => {
		const keydown = (e: KeyboardEvent) => {
			if (panel.current?.open || e.altKey || e.ctrlKey || e.metaKey || e.repeat) return;
			if (e.key === "Escape") {
				close();
				return;
			}
			if (
				e.target instanceof HTMLElement &&
				(e.target.closest("input,select,textarea") || (e.key === " " && e.target.closest("button")))
			)
				return;
			const k = e.key.toLowerCase();
			const modes = ["album", "focus", "constellation", "impulse", "cinema", "reading", "karaoke"];
			if (/^[1-7]$/.test(k)) p.set("scene", modes[Number(k) - 1]);
			else if (k === "d") toggleDemo();
			else if (k === "m") void toggleCompact();
			else if (k === "p") setStats((old) => !old);
			else if (k === "e") p.set("edge", String(!p.edge));
			else if (k === "t") p.set("translate", String(!p.translate));
			else if (k === "l") {
				const langs = ["es", "en", "pt", "fr", "de", "it"];
				p.set("language", langs[(langs.indexOf(p.language) + 1) % langs.length]);
			} else if (k === "r") p.set("ambientMotion", p.ambientMotion === "off" ? "on" : "off");
			else if (k === "+" || k === "-" || k === "=")
				p.set(
					"offset",
					String(Math.max(-3000, Math.min(3000, p.offset + (k === "-" ? -100 : 100))))
				);
			else if (k === " " && media) {
				e.preventDefault();
				control("media_play_pause");
			} else if (k === "arrowright" || k === "arrowleft")
				control(k === "arrowright" ? "media_next" : "media_previous");
		};
		window.addEventListener("keydown", keydown);
		return () => window.removeEventListener("keydown", keydown);
	}, [p, control, media, toggleDemo, toggleCompact]);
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
			{media && <SeekBar key={trackKey + "\u001f" + artist} media={media} seek={seek} />}
		</div>
	);
	const reading = p.scene === "reading" || p.scene === "album";
	const size = Math.max(0.65, Math.min(2, Number(scale) || 1));
	return (
		<main
			ref={root}
			className={`music-room scene-${p.scene} motion-${p.motion}`}
			data-playing={!!media?.is_playing}
			data-light={p.light}
			data-compact={compact}
			data-ambient-motion={p.ambientMotion}
			data-transition={p.transition}
			data-clock={p.clock}
			data-glass={p.glass}
			data-record={p.record}
			style={
				{
					"--weight": p.weight,
					"--halo": p.light === "none" ? 0 : p.lightPower / 100,
					"--halo-radius":
						(p.light === "none" ? 0 : p.lightPower * (p.light === "neon" ? 0.36 : 0.16)) + "px",
					"--speed": p.speed / 100,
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
			{!compact && (
				<AmbientBackdrop
					image={image}
					mode={p.motion}
					playing={!!media?.is_playing && p.ambientMotion !== "off"}
					system={p.ambientMotion === "system"}
					speed={p.speed}
				/>
			)}
			<div className="room-shade" />
			{!compact && (
				<AlbumFrame
					lit={p.edge}
					scale={size}
					lap={p.lap}
					style={p.border}
					playing={!!media?.is_playing && p.ambientMotion !== "off"}
				/>
			)}
			{stats && !compact && <RoomStats />}
			<Clock />
			<nav className="room-tools" aria-label="Music Mode">
				<button
					aria-label={compact ? "Expandir" : "Minirreproductor"}
					title="Mini · M"
					onClick={toggleCompact}
				>
					{compact ? <Maximize2 size={17} /> : <Minimize2 size={17} />}
				</button>
				{compact ? (
					<button aria-label="Cerrar" onClick={close}>
						<X size={17} />
					</button>
				) : (
					<button
						className="music-gear"
						aria-label="Music settings"
						title="Ajustes de música"
						onClick={() => panel.current?.showModal()}
					>
						<Settings size={19} />
					</button>
				)}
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
					<h2 id="music-panel-title">Ajustes de música</h2>
					<button aria-label="Close customization" onClick={() => panel.current?.close()}>
						<X size={16} />
					</button>
				</header>
				<div className="room-actions">
					<button onClick={toggleDemo}>{demo ? "Volver a mi música" : "Probar demo"}</button>
					<button onClick={() => setStats((old) => !old)} aria-pressed={stats}>
						{stats ? "Ocultar FPS" : "Ver FPS"}
					</button>
					{media && (
						<label>
							Importar LRC
							<input
								type="file"
								accept=".lrc"
								onChange={(e) => {
									const f = e.target.files?.[0];
									if (f) void importLrc(f);
									e.target.value = "";
								}}
							/>
						</label>
					)}
					{lyrics.source === "LRC local" && <button onClick={clearLocal}>Quitar LRC</button>}
				</div>
				{error && <p role="alert">{error}</p>}
				{lyrics.status === "synced" && (
					<p className="music-source">
						{lyrics.source ?? "LRCLIB"} ·{" "}
						{lyrics.estimated !== false ? "Ritmo estimado" : "Por palabra"}
						{hdArt ? " · Portada HD" : ""}
					</p>
				)}
				<MusicControls p={p} />
				<button className="room-exit" onClick={close}>
					Salir del modo música
				</button>
			</dialog>
			{compact ? (
				<div className="compact-line">{line?.text || artist}</div>
			) : (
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
								<small>Letra sin sincronización</small>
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
								instant={p.transition === "none"}
								translated={translated}
								seek={media?.seek_enabled ? seek : undefined}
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
								{translated?.[index] && (
									<div className="karaoke-translation">{translated[index]}</div>
								)}
							</div>
						) : (
							<WordScene
								key={p.scene}
								appearance={[
									p.font,
									p.weight,
									p.size,
									p.light,
									p.lightPower,
									p.tint,
									p.color,
									colors?.[0]
								].join("|")}
								scene={p.scene}
								transition={p.transition}
								lines={lyrics.lines}
								index={index}
								media={playback}
								translated={translated}
							/>
						)}
						{["focus", "impulse", "constellation"].includes(p.scene) && translated?.[index] && (
							<div className="motion-translation karaoke-translation">{translated[index]}</div>
						)}
						{translationMessage && (
							<div className="translation-status" role="status">
								{translationMessage}
							</div>
						)}
					</section>
				</div>
			)}
			<footer className="room-footer">
				{(!reading || compact) && (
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
