import { useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { useSettingsSync } from "../../hooks/useSettingsSync";

export const scenes = {
	focus: "Word Focus",
	impulse: "Impulso",
	album: "Karaoke con portada",
	constellation: "Constellation",
	cinema: "Cinema",
	reading: "Reading",
	karaoke: "Karaoke"
};
export const transitions = {
	rise: "Rise",
	fade: "Fade",
	slide: "Side slide",
	zoom: "Zoom",
	focus: "Soft focus",
	sweep: "Karaoke wipe",
	depth: "Profundidad",
	momentum: "Impulso lateral",
	none: "Instantánea"
};
export type LyricTransition = keyof typeof transitions;
export const faces = {
	"space-grotesk": '"Space Grotesk Variable", sans-serif',
	unbounded: '"Unbounded Variable", sans-serif',
	sora: '"Sora Variable", sans-serif',
	outfit: '"Outfit Variable", sans-serif',
	modern: '"Inter Variable", "Segoe UI", sans-serif',
	editorial: '"Playfair Display Variable", Georgia, serif',
	condensed: '"Oswald Variable", "Arial Narrow", sans-serif'
};
export const clockFaces = {
	serif: faces.editorial,
	rounded: '"Trebuchet MS", sans-serif',
	classic: "Georgia, serif",
	light: '"Segoe UI Light", sans-serif',
	mono: "Consolas, monospace",
	tall: faces.condensed,
	modern: faces.modern
};
export const borders = {
	wave: "Onda clásica",
	twin: "Doble ola",
	comet: "Cometa",
	dots: "Puntos",
	outline: "Contorno fijo"
};
export const lights = { soft: "Suave", neon: "Neón", spot: "Foco", none: "Sin halo" };
export const backgrounds = {
	liquid: "Liquid clásico",
	fluid: "Fluido HD",
	aurora: "Aurora",
	drift: "Desplazamiento",
	breathe: "Desenfoque pulsante",
	orbit: "Órbita",
	still: "Estático"
};
const defaults = {
	border: "wave",
	light: "soft",
	lightPower: "70",
	speed: "100",
	weight: "800",
	hd: "true",
	scene: "focus",
	transition: "rise",
	ambientMotion: "on",
	font: "modern",
	size: "100",
	blur: "18",
	motion: "liquid",
	edge: "true",
	edgeTint: "white",
	edgeColor: "#ffffff",
	translate: "false",
	language: "es",
	offset: "0",
	lap: "6",
	glow: "85",
	beat: "true",
	tint: "white",
	color: "#a9c2ff",
	clock: "serif",
	clockSize: "100",
	glass: "frosted",
	opacity: "65",
	playerSize: "100",
	record: "false"
};
type Key = keyof typeof defaults;
const keys = Object.keys(defaults) as Key[];
const storageKey = (key: Key) => "bloom-room-" + key;
function bounded(value: string, min: number, max: number, fallback: number) {
	const n = Number(value);
	return Number.isFinite(n) && value.trim() ? Math.min(max, Math.max(min, n)) : fallback;
}
function choice<T extends object>(choices: T, value: string, fallback: keyof T): keyof T {
	return Object.prototype.hasOwnProperty.call(choices, value) ? (value as keyof T) : fallback;
}

export function useMusicPreferences() {
	const [values, setValues] = useState(
		() =>
			Object.fromEntries(
				keys.map((k) => [k, localStorage.getItem(storageKey(k)) ?? defaults[k]])
			) as typeof defaults
	);
	const update = (key: Key, value: string) =>
		setValues((prev) => (prev[key] === value ? prev : { ...prev, [key]: value }));
	useSettingsSync(
		Object.fromEntries(
			keys.map((k) => [storageKey(k), (value: unknown) => update(k, String(value))])
		)
	);
	const set = (key: Key, value: string) => {
		update(key, value);
		localStorage.setItem(storageKey(key), value);
		invoke("save_setting", { key: storageKey(key), value }).catch(console.error);
	};
	return {
		...values,
		set,
		transition: choice(transitions, values.transition, "rise"),
		border: choice(borders, values.border, "wave"),
		light: choice(lights, values.light, "soft"),
		motion: choice(backgrounds, values.motion, "liquid"),
		lightPower: bounded(values.lightPower, 0, 100, 70),
		speed: bounded(values.speed, 25, 200, 100),
		weight: bounded(values.weight, 400, 900, 800),
		hd: values.hd === "true",
		scene: choice(scenes, values.scene, "focus"),
		font: choice(faces, values.font, "modern"),
		size: bounded(values.size, 70, 150, 100),
		blur: bounded(values.blur, 0, 48, 18),
		lap: bounded(values.lap, 2, 16, 6),
		glow: bounded(values.glow, 10, 100, 85),
		opacity: bounded(values.opacity, 0, 100, 65),
		playerSize: bounded(values.playerSize, 75, 135, 100),
		clockSize: bounded(values.clockSize, 65, 145, 100),
		edgeColor: /^#[0-9a-f]{6}$/i.test(values.edgeColor) ? values.edgeColor : "#ffffff",
		translate: values.translate === "true",
		offset: bounded(values.offset, -3000, 3000, 0),
		color: /^#[0-9a-f]{6}$/i.test(values.color) ? values.color : defaults.color,
		clock: choice({ ...clockFaces, hidden: "" }, values.clock, "serif"),
		edge: values.edge === "true",
		beat: values.beat === "true",
		record: values.record === "true"
	};
}
export type MusicPreferences = ReturnType<typeof useMusicPreferences>;
