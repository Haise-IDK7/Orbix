import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { StarCanvas } from "../../src/components/music/StarCanvas";
import { AlbumFrame } from "../../src/components/music/AlbumFrame";
import { AmbientBackdrop } from "../../src/components/music/AmbientBackdrop";
import "../../src/components/music/MusicRoom.css";
const words = Array.from({ length: 64 }, (_, i) => ({
	text: "Word " + i,
	timeMs: i * 240,
	runStart: 0,
	line: 0
}));
function Fixture() {
	const [i, set] = useState(0);
	useEffect(() => {
		const id = setInterval(() => set((x) => (x + 1) % 64), 240);
		return () => clearInterval(id);
	}, []);
	return (
		<main
			className="music-room scene-constellation motion-liquid"
            data-ambient-motion="on" data-playing="true"
			style={
				{
					"--face": "sans-serif",
					"--size": 1,
					"--a": "#ab4755",
					"--b": "#456aa3",
					"--glow": 1,
					"--blur": "18px",
					"--edge-color": "#ff8799"
				} as React.CSSProperties
			}
		>
			<AmbientBackdrop image="/orbix.png" mode="liquid" />
			<div style={{ gridRow: 2, display: "grid", placeItems: "center" }}>
				<StarCanvas words={words} active={i} playing />
			</div>
			<AlbumFrame scale={1} lit lap={4} />
		</main>
	);
}
createRoot(document.getElementById("root")!).render(<Fixture />);
