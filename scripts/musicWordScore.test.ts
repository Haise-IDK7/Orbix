import { expect, test } from "bun:test";
import { wordScore } from "../src/components/music/wordScore";

test("preserves word ends, rests and new runs from the native score", () => {
	const words = wordScore(
		[
			{
				timeMs: 0,
				text: "uno dos",
				words: [
					{ text: "uno", timeMs: 0, endMs: 390 },
					{ text: "dos", timeMs: 730, endMs: 970 }
				]
			},
			{ timeMs: 5000, text: "tres" }
		],
		6000
	);
	expect(words.map((w) => [w.timeMs, w.endMs, w.runStart])).toEqual([
		[0, 390, 0],
		[730, 970, 0],
		[5000, 6000, 2]
	]);
});
test("line timings interpolate words without crossing the next line", () => {
	const words = wordScore(
		[
			{ timeMs: 1000, text: "aa bbbb" },
			{ timeMs: 1600, text: "" },
			{ timeMs: 2000, text: "fin" }
		],
		2700
	);
	expect(words.map((w) => [w.timeMs, w.endMs, w.runStart])).toEqual([
		[1000, 1200, 0],
		[1200, 1600, 0],
		[2000, 2700, 2]
	]);
});
