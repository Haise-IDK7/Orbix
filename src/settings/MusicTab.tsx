import { useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { Music2, Layers, Type, Scaling, Blend, Sparkles, Frame } from "lucide-react";
import { scenes, useMusicPreferences } from "../components/music/preferences";
import { SettingRow } from "./SettingRow";

export function MusicTab() {
	const p = useMusicPreferences();
	const [error, setError] = useState("");
	return (
		<div className="setting-group">
			<SettingRow
				icon={Music2}
				label="Full-screen Music Mode"
				desc={error || "Album art and lyrics from your current Windows media player"}
			>
				<button
					className="settings-chip"
					onClick={() => {
						setError("");
						invoke("open_music_room").catch(() => setError("Couldn’t open Music Mode. Try again."));
					}}
				>
					Open
				</button>
			</SettingRow>
			<SettingRow
				icon={Layers}
				label="Lyric style"
				desc="Karaoke estimates word timing for line-synced lyrics"
			>
				<select
					aria-label="Lyric style"
					className="settings-select"
					value={p.scene}
					onChange={(e) => p.setScene(e.target.value)}
				>
					{Object.entries(scenes).map(([key, label]) => (
						<option key={key} value={key}>
							{label}
						</option>
					))}
				</select>
			</SettingRow>
			<SettingRow icon={Type} label="Lyric typeface">
				<select
					aria-label="Lyric typeface"
					className="settings-select"
					value={p.font}
					onChange={(e) => p.setFont(e.target.value)}
				>
					<option value="modern">Inter</option>
					<option value="editorial">Playfair Display</option>
					<option value="condensed">Oswald</option>
				</select>
			</SettingRow>
			<SettingRow icon={Scaling} label="Lyric size" desc={p.size + "%"}>
				<input
					aria-label="Lyric size"
					className="settings-slider"
					type="range"
					min="70"
					max="150"
					step="5"
					value={p.size}
					onChange={(e) => p.setSize(e.target.value)}
				/>
			</SettingRow>
			<SettingRow icon={Blend} label="Background blur" desc={p.blur + " px"}>
				<input
					aria-label="Background blur"
					className="settings-slider"
					type="range"
					min="0"
					max="48"
					step="2"
					value={p.blur}
					onChange={(e) => p.setBlur(e.target.value)}
				/>
			</SettingRow>
			<SettingRow icon={Sparkles} label="Background animation">
				<select
					aria-label="Background animation"
					className="settings-select"
					value={p.motion}
					onChange={(e) => p.setMotion(e.target.value)}
				>
					<option value="still">Still</option>
					<option value="drift">Slow drift</option>
					<option value="breathe">Breathing blur</option>
				</select>
			</SettingRow>
			<SettingRow
				icon={Frame}
				label="Album-colored edge"
				desc="Trace the screen and clock notch"
				divider={false}
			>
				<label className="toggle-switch">
					<input
						type="checkbox"
						aria-label="Album-colored edge"
						checked={p.edge}
						onChange={(e) => p.setEdge(String(e.target.checked))}
					/>
					<span className="slider" />
				</label>
			</SettingRow>
		</div>
	);
}
