import { FluidLayer } from "./FluidLayer";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";

export function AmbientBackdrop({
	image,
	mode,
	speed = 100,
	playing = true,
	system = false
}: {
	image?: string;
	mode: string;
	speed?: number;
	playing?: boolean;
	system?: boolean;
}) {
	const reduced = useReducedMotion();
	const immersive = mode === "liquid" || mode === "aurora" || mode === "orbit";
	return (
		<div className="room-backdrop" aria-hidden="true">
			<AnimatePresence initial={false}>
				<motion.div
					className="ambient-art"
					key={image || "empty"}
					initial={{ opacity: 0 }}
					animate={{ opacity: 1 }}
					exit={{ opacity: 0 }}
					transition={{ duration: reduced ? 0 : 1.6 }}
				>
					{image && <img className="ambient-cover" src={image} alt="" />}
					{mode === "fluid" && image && (
						<FluidLayer image={image} speed={speed} playing={playing && !(system && reduced)} />
					)}
					{immersive && image && (
						<div className="ambient-silhouette">
							<img src={image} alt="" />
						</div>
					)}
				</motion.div>
			</AnimatePresence>
			{immersive && (
				<div className="ambient-colors">
					<i />
					<i />
					<i />
				</div>
			)}
			<div className="ambient-vignette" />
		</div>
	);
}
