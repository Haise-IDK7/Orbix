import { transitions, scenes, type MusicPreferences } from "./preferences";
import "./MusicControls.css";

export function MusicControls({ p }: { p: MusicPreferences }) {
	type Key = Parameters<MusicPreferences["set"]>[0];
	const select = (key: Key, label: string, options: Record<string, string>) => (
		<label className="music-option">
			<span>{label}</span>
			<select value={String(p[key])} onChange={(e) => p.set(key, e.target.value)}>
				{Object.entries(options).map(([id, name]) => (
					<option key={id} value={id}>
						{name}
					</option>
				))}
			</select>
		</label>
	);
	const range = (key: Key, label: string, min: number, max: number, step: number, unit: string) => (
		<label className="music-option music-range">
			<span>{label}</span>
			<input
				type="range"
				aria-label={label}
				min={min}
				max={max}
				step={step}
				value={Number(p[key])}
				onChange={(e) => p.set(key, e.target.value)}
			/>
			<output>
				{String(p[key])}
				{unit}
			</output>
		</label>
	);
	const toggle = (key: Key, label: string) => (
		<label className="music-option">
			<span>{label}</span>
			<input
				type="checkbox"
				checked={p[key] === true}
				onChange={(e) => p.set(key, String(e.target.checked))}
			/>
		</label>
	);
	return (
		<div className="music-controls">
			<fieldset>
				<legend>Lyrics</legend>
				{select("scene", "Lyric style", scenes)}
                {select("transition", "Lyric transition", transitions)}
                {select("ambientMotion", "Edge and background motion", { on: "Animate", system: "Follow Windows" })}
				{select("font", "Lyric typeface", {
					"outfit": "Outfit",
					"sora": "Sora",
					"unbounded": "Unbounded",
					"space-grotesk": "Space Grotesk",
					modern: "Inter",
					editorial: "Playfair Display",
					condensed: "Oswald"
				})}
				{range("size", "Lyric size", 70, 150, 5, "%")}
				{select("tint", "Highlight color", {
					album: "From album cover",
					white: "White",
					custom: "Custom"
				})}
				{p.tint === "custom" && (
					<label className="music-option">
						<span>Custom color</span>
						<input type="color" value={p.color} onChange={(e) => p.set("color", e.target.value)} />
					</label>
				)}
			</fieldset>
			<fieldset>
				<legend>Timing and translation</legend>
				{range("offset", "Lyrics timing", -3000, 3000, 100, " ms")}
				<p className="music-help">
					Positive values bring lyrics forward. Word timing is estimated when only line timing is
					available.
				</p>
				{toggle("translate", "Karaoke translation")}
				{p.translate &&
					select("language", "Translate to", {
						es: "Spanish",
						en: "English",
						pt: "Portuguese",
						fr: "French",
						de: "German",
						it: "Italian"
					})}
			</fieldset>
			<fieldset>
				<legend>Artwork</legend>
				{select("motion", "Background animation", {
					liquid: "Liquid cover",
					aurora: "Album aurora",
					drift: "Slow drift",
					breathe: "Breathing blur",
					still: "Still"
				})}
				{range("blur", "Background blur", 0, 48, 2, " px")}
			</fieldset>
			<fieldset>
				<legend>Edge light</legend>
				{toggle("edge", "Perimeter light")}
				{p.edge && (
					<>
						{select("edgeTint", "Edge color", {
							white: "Bright white",
							album: "From album cover",
							custom: "Custom"
						})}
						{p.edgeTint === "custom" && (
							<label className="music-option">
								<span>Custom edge color</span>
								<input
									type="color"
									value={p.edgeColor}
									onChange={(e) => p.set("edgeColor", e.target.value)}
								/>
							</label>
						)}
						{range("lap", "Wave travel time", 2, 16, 1, " s")}
						{range("glow", "Glow intensity", 10, 100, 5, "%")}
						{toggle("beat", "React to bass")}
					</>
				)}
			</fieldset>
			<fieldset>
				<legend>Clock</legend>
				{select("clock", "Clock face", {
					serif: "Serif",
					classic: "Classic",
					rounded: "Rounded",
					light: "Light",
					mono: "Mono",
					modern: "Modern",
					tall: "Tall",
					hidden: "Hidden"
				})}
				{p.clock !== "hidden" && range("clockSize", "Clock size", 65, 145, 5, "%")}
			</fieldset>
			<fieldset>
				<legend>Player</legend>
				{select("glass", "Player finish", {
					frosted: "Frosted glass",
					liquid: "Liquid glass",
					dark: "Dark glass"
				})}
				{range("opacity", "Card opacity", 0, 100, 5, "%")}
				{range("playerSize", "Player size", 75, 135, 5, "%")}
				{toggle("record", "Spinning record")}
			</fieldset>
		</div>
	);
}
