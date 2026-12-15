import {
	borders,
	lights,
	backgrounds,
	transitions,
	scenes,
	type MusicPreferences
} from "./preferences";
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
				<legend>Letra y animación</legend>
				{select("scene", "Estilo de letra", scenes)}
				{select("transition", "Transición", transitions)}

				{select("font", "Tipografía", {
					outfit: "Outfit",
					sora: "Sora",
					unbounded: "Unbounded",
					"space-grotesk": "Space Grotesk",
					modern: "Inter",
					editorial: "Playfair Display",
					condensed: "Oswald"
				})}
				{range("size", "Tamaño", 70, 150, 5, "%")}
				{range("weight", "Grosor", 400, 900, 50, "")}
			</fieldset>
			<fieldset>
				<legend>Iluminación</legend>
				{select("light", "Luz de la letra", lights)}
				{p.light !== "none" && range("lightPower", "Intensidad", 0, 100, 5, "%")}
				{select("tint", "Color activo", {
					album: "De la portada",
					white: "Blanco",
					custom: "Personalizado"
				})}
				{p.tint === "custom" && (
					<label className="music-option">
						<span>Color personalizado</span>
						<input type="color" value={p.color} onChange={(e) => p.set("color", e.target.value)} />
					</label>
				)}
			</fieldset>
			<fieldset>
				<legend>Sincronización y traducción</legend>
				{range("offset", "Ajuste de letra", -3000, 3000, 100, " ms")}
				<p className="music-help">
					Los valores positivos adelantan la letra. Si solo hay tiempos por línea, se estima el
					ritmo de las palabras.
				</p>
				{toggle("translate", "Mostrar traducción")}
				{p.translate && (
					<p className="music-help">
						La traducción puede enviar la letra a Microsoft o MyMemory según tus ajustes.
					</p>
				)}
				{p.translate &&
					select("language", "Traducir a", {
						es: "Español",
						en: "Inglés",
						pt: "Portugués",
						fr: "Francés",
						de: "Alemán",
						it: "Italiano"
					})}
			</fieldset>
			<fieldset>
				<legend>Fondo y portada</legend>
				{toggle("hd", "Buscar portada HD")}
				{select("motion", "Animación de fondo", backgrounds)}
				{p.motion !== "still" && range("speed", "Velocidad", 25, 200, 5, "%")}
				{select("ambientMotion", "Movimiento ambiental", {
					on: "Animado",
					system: "Según Windows",
					off: "En pausa"
				})}
				{range("blur", "Desenfoque", 0, 48, 2, " px")}
			</fieldset>
			<fieldset>
				<legend>Luz del borde</legend>
				{toggle("edge", "Iluminar perímetro")}
				{p.edge && (
					<>
						{select("border", "Estilo del borde", borders)}
						{select("edgeTint", "Color del borde", {
							white: "Blanco brillante",
							album: "De la portada",
							custom: "Personalizado"
						})}
						{p.edgeTint === "custom" && (
							<label className="music-option">
								<span>Color del borde</span>
								<input
									type="color"
									value={p.edgeColor}
									onChange={(e) => p.set("edgeColor", e.target.value)}
								/>
							</label>
						)}
						{p.border !== "outline" && range("lap", "Tiempo por vuelta", 2, 16, 1, " s")}
						{range("glow", "Intensidad del brillo", 10, 100, 5, "%")}
						{toggle("beat", "Reaccionar a graves")}
					</>
				)}
			</fieldset>
			<fieldset>
				<legend>Reloj</legend>
				{select("clock", "Tipografía del reloj", {
					serif: "Serif",
					classic: "Classic",
					rounded: "Rounded",
					light: "Light",
					mono: "Mono",
					modern: "Modern",
					tall: "Tall",
					hidden: "Oculto"
				})}
				{p.clock !== "hidden" && range("clockSize", "Tamaño del reloj", 65, 145, 5, "%")}
			</fieldset>
			<fieldset>
				<legend>Reproductor</legend>
				{select("glass", "Acabado", {
					frosted: "Frosted glass",
					liquid: "Liquid glass",
					dark: "Dark glass"
				})}
				{range("opacity", "Opacidad", 0, 100, 5, "%")}
				{range("playerSize", "Tamaño del reproductor", 75, 135, 5, "%")}
				{toggle("record", "Disco giratorio")}
			</fieldset>
		</div>
	);
}
