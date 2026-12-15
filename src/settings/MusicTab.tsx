import { useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { Music2 } from "lucide-react";
import { useMusicPreferences } from "../components/music/preferences";
import { MusicControls } from "../components/music/MusicControls";
import { SettingRow } from "./SettingRow";

export function MusicTab() {
	const p = useMusicPreferences();
	const [error, setError] = useState("");
	return (
		<>
			<div className="setting-group">
				<SettingRow
					icon={Music2}
					label="Orbix Native · 60 FPS"
					desc={error || "HD artwork and word-synced lyrics. Press P for frame rate, T to translate."}
				>
					<button
						className="settings-chip"
						onClick={() => {
							setError("");
							invoke("open_music_room").catch(() =>
								setError("Couldn’t open Music Mode. Try again.")
							);
						}}
					>
						Open
					</button>
				</SettingRow>
				<SettingRow
					icon={Music2}
					label="Classic Music Mode"
					desc="Use the WebView room with the appearance settings below"
				>
					<button className="settings-chip" onClick={() =>
						invoke("open_classic_music_room").catch(() => setError("Couldn’t open Classic Music Mode."))
					}>Open classic</button>
				</SettingRow>
			</div>
			<MusicControls p={p} />
		</>
	);
}
