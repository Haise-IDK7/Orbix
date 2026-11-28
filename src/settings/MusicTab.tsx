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
					label="Full-screen Music Mode"
					desc={error || "Album art and lyrics from your current Windows media player"}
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
			</div>
			<MusicControls p={p} />
		</>
	);
}
