/** Both luminance paths must land in the same band and give the same verdict on every frame. */
import { expect, test } from "bun:test";
import { cleanDir, committedRealFrames, materialize, tempDir } from "./committed-frames.ts";
import { DARK_MAX, LIGHT_MIN, medianLuminance, medianLuminanceFull, themeLuminanceOk } from "./luminance.ts";

/** Budget scales with the committed set: a loaded host decodes ~1.2 s per frame. */
const PER_FRAME_BUDGET_MS = 2_000;
const SETUP_BUDGET_MS = 30_000;
const frames = committedRealFrames();
const budgetMs = frames.length * PER_FRAME_BUDGET_MS + SETUP_BUDGET_MS;

type Verdict = { band: string; pass: boolean };

function verdict(luminance: number, theme: "dark" | "light"): Verdict {
	return {
		band: luminance <= DARK_MAX ? "dark" : luminance >= LIGHT_MIN ? "light" : "between",
		pass: themeLuminanceOk(theme, luminance),
	};
}

test("native resample matches full decode on every committed real frame", async () => {
	const dir = tempDir("perch-equivalence-");
	try {
		expect(frames.length).toBeGreaterThan(0);
		const paths = materialize(frames, dir);
		const diffs: string[] = [];
		let identical = 0;
		for (let i = 0; i < frames.length; i += 1) {
			const theme = frames[i]!.includes("-dark-real.png") ? "dark" : "light";
			const slow = verdict(await medianLuminanceFull(paths[i]!), theme);
			const fast = verdict(await medianLuminance(paths[i]!), theme);
			if (JSON.stringify(slow) === JSON.stringify(fast)) identical += 1;
			else diffs.push(`${frames[i]}: full=${JSON.stringify(slow)} fast=${JSON.stringify(fast)}`);
		}
		console.log(`equivalence: ${identical}/${frames.length} identical`);
		expect(diffs.join("\n")).toBe("");
		expect(identical).toBe(frames.length);
	} finally {
		cleanDir(dir);
	}
}, budgetMs);
