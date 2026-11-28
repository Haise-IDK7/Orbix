import { Maximize2 } from "lucide-react";
import { invoke } from "@tauri-apps/api/core";

export function MusicRoomButton() {
	return (
		<button
			type="button"
			className="lyrics-toggle-btn"
			title="Open Music Mode"
			aria-label="Open Music Mode"
			onClick={() => invoke("open_music_room").catch(console.error)}
		>
			<Maximize2 size={14} />
		</button>
	);
}
