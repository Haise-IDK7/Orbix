import { useMemo, useLayoutEffect, useRef, type CSSProperties } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import type { LyricLine } from "../lyrics/lrc";
import { wordScore, type SungWord } from "./wordScore";
import { playbackPosition, useWordIndex, type Playback } from "./playback";

const stars = [
	[48, 43],
	[31, 24],
	[17, 55],
	[37, 73],
	[54, 19],
	[72, 33],
	[61, 64],
	[82, 69],
	[85, 23],
	[28, 47],
	[50, 80],
	[69, 50]
];
function position(slot: number, page: number) {
	const [x, y] = stars[slot];
	return { x: page % 2 ? 100 - x : x, y: page % 3 === 2 ? 100 - y : y };
}

function StarMap({
	words,
	active,
	playing
}: {
	words: SungWord[];
	active: number;
	playing: boolean;
}) {
	const reduced = useReducedMotion();
	const runStart = words[active].runStart;
	const page = Math.floor((active - runStart) / stars.length);
	const start = runStart + page * stars.length;
	const visible = words.slice(start, active + 1);
	return (
		<div className="star-stage" aria-label={words[active].text} role="img">
			<AnimatePresence initial={false}>
				<motion.div
					className="star-map"
					key={start}
					initial={{ opacity: 0, scale: 0.95 }}
					animate={{ opacity: 1, scale: 1 }}
					exit={{ opacity: 0, scale: 1.05, filter: reduced ? "none" : "blur(4px)" }}
					transition={{ duration: reduced ? 0 : 0.24 }}
					data-playing={playing}
				>
					<div className="star-drift">
						<svg
							className="star-links"
							viewBox="0 0 100 100"
							preserveAspectRatio="none"
							aria-hidden="true"
						>
							{visible.flatMap((word, i) => {
								if (i === 0) return [];
								const target = position(i, page);
								return (i >= 3 && i % 2 === 1 ? [i - 1, i - 3] : [i - 1]).map((from) => {
									const p = position(from, page);
									const bend = from === i - 1 ? 0.018 : -0.025;
									const cx = (p.x + target.x) / 2 - (target.y - p.y) * bend;
									const cy = (p.y + target.y) / 2 + (target.x - p.x) * bend;
									const interval = (words[start+i+1]?.timeMs ?? word.timeMs+500) - word.timeMs;
									const arriving = start + i === active && !reduced;
									return (
										<motion.path
											key={start + i + "-" + from}
											d={`M ${p.x} ${p.y} Q ${cx} ${cy} ${target.x} ${target.y}`}
											fill="none"
											initial={{pathLength: arriving ? 0 : 1, opacity: arriving ? 0 : .42}}
											animate={{pathLength: 1, opacity: i === visible.length - 1 ? .85 : .42}}
											transition={{duration: reduced ? 0 : Math.min(.32, Math.max(.07, interval / 1900)), ease: [0.22, 0.62, 0.32, 1]}}
										/>
									);
								});
							})}
						</svg>
						{visible.map((word, i) => {
							const { x, y } = position(i, page),
								now = start + i === active;
							return (
								<div
									key={start + i}
									className={"star-node" + (now ? " current" : "")}
									aria-hidden="true"
									style={
										{
											left: x + "%",
											top: y + "%",
											"--label-room": Math.min(48, 2 * Math.min(x, 100 - x) - 3) + "cqw"
										} as CSSProperties
									}
								>
									<motion.div
										className="star-orbit"
										initial={{ opacity: 0, scale: 0.3 }}
										animate={{ opacity: now ? 1 : 0.7, scale: now ? 1 : 0.28 }}
										transition={
											reduced ? { duration: 0 } : { type: "spring", stiffness: 260, damping: 25 }
										}
									>
										<i className="star-spark" />
										<i className="star-ring" />
									</motion.div>
									<div className="star-label-anchor">
										<motion.span
											className="star-label"
											initial={{ opacity: 0, y: 16, scale: 0.65, filter: "blur(5px)" }}
											animate={{
												opacity: now ? 1 : 0.7,
												y: now ? 24 : 8,
												scale: now ? 1 : 0.34,
												filter: "blur(0px)"
											}}
											transition={
												reduced
													? { duration: 0 }
													: { type: "spring", stiffness: 260, damping: 25, mass: 0.5 }
											}
										>
											{word.text}
										</motion.span>
									</div>
								</div>
							);
						})}
					</div>
				</motion.div>
			</AnimatePresence>
		</div>
	);
}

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

function DepthFocus({ words, active }: { words: SungWord[]; active: number }) {
	const reduced = useReducedMotion();
	const previous = words[active - 1];
	return (
		<div className="depth-stage">
			{previous?.runStart === words[active].runStart && (
				<div className="depth-history" aria-hidden="true">{previous.text}</div>
			)}
			<AnimatePresence initial={false}>
				<motion.div
					key={active}
					className="depth-word"
					initial={{ opacity: 0, scale: 1.65, y: "0.65em", filter: "blur(12px)" }}
					animate={{ opacity: 1, scale: 1, y: "0em", filter: "blur(0px)" }}
					exit={{ opacity: 0, scale: 0.5, y: "-0.8em", filter: "blur(3px)" }}
					transition={{ duration: reduced ? 0 : 0.23, ease: "easeOut" }}
				>
					<span>{words[active].text}</span>
				</motion.div>
			</AnimatePresence>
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
	scene: "constellation" | "depth" | "focus" | "karaoke";
	lines: LyricLine[];
	index: number;
	media: Playback;
	translated?: string[];
}
export function WordScene({ scene, lines, index, media, translated }: Props) {
	const words = useMemo(() => wordScore(lines, media.duration_ms), [lines, media.duration_ms]);
	const active = useWordIndex(words, media);
	if (scene === "karaoke")
		return (
			<Karaoke words={words} lines={lines} index={index} clock={media} translated={translated} />
		);
	if (!words[active] || words[active].line !== index) return null;
	if (scene === "depth") return <DepthFocus words={words} active={active} />;
	if (scene === "constellation")
		return <StarMap words={words} active={active} playing={media.is_playing} />;
	return <FocusWords words={words} active={active} />;
}
