/** Report ms/frame for both luminance paths on three committed frames. No captures, no app code. */
import { cleanDir, committedRealFrames, materialize, tempDir } from "./committed-frames.ts";
import { medianLuminance, medianLuminanceFull } from "./luminance.ts";

const SAMPLES = 5;
const FRAMES = [
	"docs/design/preview/transcript-dark-real.png",
	"docs/design/preview/about-dark-real.png",
	"docs/design/preview/transcript-light-real.png",
];
const RUN_FRAMES = 40;

async function time(fn: (path: string) => Promise<number>, paths: string[]): Promise<number[]> {
	const out: number[] = [];
	for (const path of paths) {
		const samples: number[] = [];
		for (let i = 0; i < SAMPLES; i += 1) {
			const start = performance.now();
			await fn(path);
			samples.push(performance.now() - start);
		}
		out.push(samples.reduce((a, b) => a + b, 0) / samples.length);
	}
	return out;
}

function mean(values: number[]): number {
	return values.reduce((a, b) => a + b, 0) / values.length;
}

const dir = tempDir("perch-bench-");
try {
	const wanted = new Set(FRAMES);
	const frames = committedRealFrames().filter((frame) => wanted.has(frame));
	const paths = materialize(frames, dir);
	const full = await time(medianLuminanceFull, paths);
	const native = await time(medianLuminance, paths);
	for (let i = 0; i < frames.length; i += 1) {
		console.log(`${frames[i]!.split("/").at(-1)}: full ${full[i]!.toFixed(1)} ms | native ${native[i]!.toFixed(1)} ms`);
	}
	const fullMs = mean(full), nativeMs = mean(native);
	console.log(`mean: full ${fullMs.toFixed(1)} ms/frame | native ${nativeMs.toFixed(1)} ms/frame`);
	console.log(`${RUN_FRAMES}-frame run: full ${(fullMs * RUN_FRAMES / 1000).toFixed(1)} s | native ${(nativeMs * RUN_FRAMES / 1000).toFixed(1)} s | saved ${((fullMs - nativeMs) * RUN_FRAMES / 1000).toFixed(1)} s`);
} finally {
	cleanDir(dir);
}
