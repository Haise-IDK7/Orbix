import { useStoredSetting } from "../../hooks/useStoredSetting";

export const scenes = {
	cinema: "Cinema",
	constellation: "Constellation",
	reading: "Reading",
	karaoke: "Karaoke"
};
export const faces = {
	modern: '"Inter Variable", "Segoe UI", sans-serif',
	editorial: '"Playfair Display Variable", Georgia, serif',
	condensed: '"Oswald Variable", "Arial Narrow", sans-serif'
};
export function useMusicPreferences() {
	const [scene, setScene] = useStoredSetting("bloom-room-scene", "cinema");
	const [font, setFont] = useStoredSetting("bloom-room-font", "modern");
	const [size, setSize] = useStoredSetting("bloom-room-size", "100");
	const [blur, setBlur] = useStoredSetting("bloom-room-blur", "18");
	const [motion, setMotion] = useStoredSetting("bloom-room-motion", "drift");
	const [edge, setEdge] = useStoredSetting("bloom-room-edge", "true");
	return {
		scene: Object.prototype.hasOwnProperty.call(scenes, scene)
			? (scene as keyof typeof scenes)
			: ("cinema" as const),
		font: Object.prototype.hasOwnProperty.call(faces, font)
			? (font as keyof typeof faces)
			: ("modern" as const),
		size: bounded(size, 70, 150, 100),
		blur: bounded(blur, 0, 48, 18),
		motion,
		edge: edge === "true",
		setScene,
		setFont,
		setSize,
		setBlur,
		setMotion,
		setEdge
	};
}
function bounded(value: string, min: number, max: number, fallback: number) {
	const n = Number(value);
	return Number.isFinite(n) && value.trim() ? Math.min(max, Math.max(min, n)) : fallback;
}
