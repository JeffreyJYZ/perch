/**
 * Window plumbing for the two native surfaces. The webview snapshot cannot see a native sibling
 * view, so each surface is photographed as a whole window with `screencapture -l <windowNumber>`.
 * The number is the same `window <label> number <n>` line crust prints at create, read from the
 * boot log the harness already watches.
 */
import { png } from "./launcher.ts";

/** The first `window <label> number <n>,` line crust prints at window create. */
export function readWindowNumber(logText: string, label = "main"): number {
	const match = logText.match(new RegExp(`window\\s+${label}\\s+number\\s+(\\d+),`));
	return match ? Number(match[1]) : 0;
}

/** Photograph one window by its number; a nonzero exit is the exact refusal, never a guess. */
export function shotWindow(windowNumber: number, destination: string): void {
	const run = Bun.spawnSync(
		["screencapture", "-x", "-o", "-l", String(windowNumber), destination],
		{ stdout: "ignore", stderr: "pipe" },
	);
	if (run.exitCode !== 0) {
		const detail = new TextDecoder().decode(run.stderr).trim();
		throw new Error(`screencapture -l ${windowNumber}: ${detail || `exit ${run.exitCode}`}`);
	}
	if (!png(destination)) throw new Error(`screencapture -l ${windowNumber}: no PNG written`);
}

/** A target frame only counts when it differs from the app-without-the-view baseline. */
export function distinguishable(
	baseline: { median: number; mean: number },
	target: { median: number; mean: number },
): boolean {
	if (target.mean < 3) return false; // an all-black frame is a failed capture, not a panel
	return Math.abs(target.median - baseline.median) >= 3 || Math.abs(target.mean - baseline.mean) >= 3;
}
