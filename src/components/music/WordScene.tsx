import { useMemo, useLayoutEffect, useRef } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import type { LyricLine } from "../lyrics/lrc";
import { wordScore, type SungWord } from "./wordScore";
import { playbackPosition, useWordIndex, type Playback } from "./playback";

import type { LyricTransition } from "./preferences";
import { StarCanvas } from "./StarCanvas";

function FocusWords({ words, active }: { words: SungWord[]; active: number }) {
	const reduced = useReducedMotion();
	const current = words[active];
	// Each word keeps its DOM identity while moving from preview to lead to history.
	const visible = [active - 1, active, active + 1].filter(
		(i) => words[i]?.runStart === current.runStart
	);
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
									y: "1.6em",
									scale: 0.42,
									filter: reduced ? "none" : "blur(6px)"
								}}
								animate={{
									opacity: role === 0 ? 1 : role < 0 ? 0.48 : 0.76,
									y: role === 0 ? "0em" : role < 0 ? "-1.05em" : "1.12em",
									x: role === 0 ? "0em" : role < 0 ? "-.38em" : ".44em",
                                    rotate: reduced ? 0 : role * -3,
									scale: role === 0 ? 1 : role < 0 ? 0.3 : 0.38,
									filter: reduced || role === 0 ? "blur(0px)" : role > 0 ? "blur(2px)" : "blur(.6px)"
								}}
								exit={{
									opacity: 0,
									y: "-1.6em",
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
	words,
	lines,
	index,
	clock,
	translated
}: {
	words: SungWord[];
	lines: LyricLine[];
	index: number;
	clock: Playback;
	translated?: string[];
}) {
	const reduced = useReducedMotion();
	const box = useRef<HTMLDivElement>(null);
	const lineWords = useMemo(() => words.filter((w) => w.line === index), [words, index]);
	useLayoutEffect(() => {
		let frame = 0;
		const spans = box.current?.querySelectorAll<HTMLElement>(".karaoke-word") ?? [];
		const tick = () => {
			const time = playbackPosition(clock);
			lineWords.forEach((w, i) => {
				const end =
					lineWords[i + 1]?.timeMs ??
					lines[index + 1]?.timeMs ??
					(clock.duration_ms || w.timeMs + 2000);
				const fill = Math.max(0, Math.min(1, (time - w.timeMs) / Math.max(1, end - w.timeMs)));
				spans[i]?.style.setProperty("--fill", fill * 100 + "%");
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
			<div className="room-next">{lines[index + 1]?.text}</div>
		</div>
	);
}

interface Props {
 transition: LyricTransition;
	scene: "constellation" | "focus" | "karaoke";
	lines: LyricLine[];
	index: number;
	media: Playback;
	translated?: string[];
}
export function WordScene({ transition, scene, lines, index, media, translated }: Props) {
	const words = useMemo(() => wordScore(lines, media.duration_ms), [lines, media.duration_ms]);
	const active = useWordIndex(words, media);
	if (scene === "karaoke")
		return (
			<Karaoke words={words} lines={lines} index={index} clock={media} translated={translated} />
		);
	if (!words[active] || words[active].line !== index) return null;
	if (scene === "constellation")
		return <StarCanvas transition={transition} words={words} active={active} playing={media.is_playing} />;
	return <FocusWords words={words} active={active} />;
}
