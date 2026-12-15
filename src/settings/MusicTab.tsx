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
					label="Modo música"
					desc={
						error ||
						"Portada HD y letras sincronizadas. Puedes ajustar el diseño sin salir de la canción."
					}
				>
					<button
						className="settings-chip"
						onClick={() => {
							setError("");
							invoke("open_music_room").catch(() => setError("No se pudo abrir el modo música."));
						}}
					>
						Abrir
					</button>
				</SettingRow>
			</div>
			<MusicControls p={p} />
		</>
	);
}
