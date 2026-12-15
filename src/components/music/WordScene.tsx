import { useMemo, useLayoutEffect, useRef } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import type { LyricLine } from "../lyrics/lrc";
import { wordScore, type SungWord } from "./wordScore";
import { playbackPosition, useWordIndex, type Playback } from "./playback";

import type { LyricTransition } from "./preferences";
import { StarCanvas } from "./StarCanvas";

function FocusWords({
	words,
	active,
	impulse,
	instant
}: {
	words: SungWord[];
	active: number;
	impulse: boolean;
	instant: boolean;
}) {
	const reduced = useReducedMotion() || instant;
	const current = words[active];
	// Each word keeps its DOM identity while moving from preview to lead to history.
	const visible = (
		impulse ? [active - 2, active - 1, active] : [active - 1, active, active + 1]
	).filter((i) => words[i]?.runStart === current.runStart);
	return (
		<div className="word-focus" aria-label={current.text}>
			<div className="focus-pulse">
				<AnimatePresence initial={false}>
					{visible.map((i) => {
						const role = i - active;
						return (
							<motion.div
								key={i}
								className={"focus-word " + (role === 0 ? "lead" : "secondary")}
								data-role={role}
								aria-hidden={role !== 0}
								initial={{
									opacity: 0,
									y: impulse ? "1.1em" : "1.6em",
									x: impulse ? (i % 2 ? "-1.3em" : "1.3em") : "0em",
									scale: impulse ? 1.32 : 0.42,
									filter: reduced ? "none" : "blur(6px)"
								}}
								animate={{
									opacity: role === 0 ? 1 : role === -2 ? 0.28 : role < 0 ? 0.48 : 0.76,
									y: role === 0 ? "0em" : role === -2 ? "-1.44em" : role < 0 ? "-.94em" : "1.12em",
									x:
										role === 0
											? "0em"
											: impulse
												? i % 2
													? ".64em"
													: "-.64em"
												: role < 0
													? "-.38em"
													: ".44em",
									rotate: reduced ? 0 : role * -3,
									scale:
										role === 0 ? 1 : role === -2 ? 0.27 : impulse ? 0.49 : role < 0 ? 0.3 : 0.38,
									filter:
										reduced || role === 0 ? "blur(0px)" : role > 0 ? "blur(2px)" : "blur(.6px)"
								}}
								exit={{
									opacity: 0,
									y: "-1.8em",
									scale: 0.24,
									filter: reduced ? "none" : "blur(6px)"
								}}
								transition={
									reduced
										? { duration: 0 }
										: { type: "spring", stiffness: 170, damping: 25, mass: 0.7 }
								}
							>
								<span>{words[i].text}</span>
							</motion.div>
						);
					})}
				</AnimatePresence>
			</div>
		</div>
	);
}

function Karaoke({
	album,
	instant,
	words,
	lines,
	index,
	clock,
	translated
}: {
	album: boolean;
	instant: boolean;
	words: SungWord[];
	lines: LyricLine[];
	index: number;
	clock: Playback;
	translated?: string[];
}) {
	const reduced = useReducedMotion() || instant;
	const box = useRef<HTMLDivElement>(null);
	const lineWords = useMemo(() => words.filter((w) => w.line === index), [words, index]);
	useLayoutEffect(() => {
		let frame = 0;
		const spans = box.current?.querySelectorAll<HTMLElement>(".karaoke-word") ?? [];
		const tick = () => {
			const time = playbackPosition(clock);
			lineWords.forEach((w, i) => {
				const end =
					w.endMs ??
					lineWords[i + 1]?.timeMs ??
					lines[index + 1]?.timeMs ??
					(clock.duration_ms || w.timeMs + 2000);
				const fill = Math.max(0, Math.min(1, (time - w.timeMs) / Math.max(1, end - w.timeMs)));
				const percent = fill * 100 + "%";
				if (spans[i] && spans[i].style.getPropertyValue("--fill") !== percent)
					spans[i].style.setProperty("--fill", percent);
				const active = String(time >= w.timeMs && time < end);
				if (spans[i]?.dataset.active !== active) spans[i]?.setAttribute("data-active", active);
			});
			if (clock.is_playing) frame = requestAnimationFrame(tick);
		};
		tick();
		return () => cancelAnimationFrame(frame);
	}, [
		lineWords,
		lines,
		index,
		clock.position_ms,
		clock.position_updated_at,
		clock.duration_ms,
		clock.is_playing
	]);
	return (
		<div className="karaoke-stage">
			{album && (
				<div className="album-history" aria-hidden="true">
					{[index - 2, index - 1].map((i) => (
						<div key={i}>{lines[i]?.text}</div>
					))}
				</div>
			)}
			<AnimatePresence initial={false} mode="sync">
				<motion.div
					key={index}
					className="karaoke-current"
					initial={{ opacity: 0, y: reduced ? 0 : 55, scale: 0.97 }}
					animate={{ opacity: 1, y: 0, scale: 1 }}
					exit={{ opacity: 0, y: reduced ? 0 : -55, scale: 0.97 }}
					transition={{ duration: reduced ? 0 : 0.32, ease: [0.2, 0.65, 0.25, 1] }}
				>
					<div ref={box} className="room-karaoke" aria-label={lines[index]?.text}>
						{lineWords.map((w, i) => (
							<span className="karaoke-word" key={i} aria-hidden="true">
								<span>{w.text}</span>
							</span>
						))}
					</div>
					{translated?.[index] && <div className="karaoke-translation">{translated[index]}</div>}
				</motion.div>
			</AnimatePresence>
			<div className="room-next" key={"next" + index}>
				{lines[index + 1]?.text}
			</div>
			{album && <div className="album-after">{lines[index + 2]?.text}</div>}
		</div>
	);
}

interface Props {
	transition: LyricTransition;
	scene: "constellation" | "focus" | "karaoke" | "album" | "impulse";
	appearance: string;
	lines: LyricLine[];
	index: number;
	media: Playback;
	translated?: string[];
}
export function WordScene(props: Props) {
	const words = useMemo(
		() => wordScore(props.lines, props.media.duration_ms),
		[props.lines, props.media.duration_ms]
	);
	if (props.scene === "karaoke" || props.scene === "album") {
		const { lines, index, media, translated, scene, transition } = props;
		return (
			<Karaoke
				key={scene}
				words={words}
				lines={lines}
				index={index}
				clock={media}
				translated={translated}
				instant={transition === "none"}
				album={scene === "album"}
			/>
		);
	}
	return <MotionWords {...props} words={words} />;
}
function MotionWords({
	transition,
	scene,
	index,
	media,
	appearance,
	words
}: Props & { words: SungWord[] }) {
	const active = useWordIndex(words, media);
	if (!words[active] || words[active].line !== index) return null;
	if (scene === "constellation")
		return (
			<StarCanvas
				appearance={appearance}
				transition={transition}
				words={words}
				active={active}
				playing={media.is_playing}
			/>
		);
	return (
		<FocusWords
			words={words}
			active={active}
			impulse={scene === "impulse"}
			instant={transition === "none"}
		/>
	);
}
