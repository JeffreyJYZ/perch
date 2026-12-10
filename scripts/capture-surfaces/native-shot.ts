/**
 * One native surface. The webview snapshot cannot see a native sibling view, so this photographs the
 * whole window with `screencapture -l <windowNumber>`. The browser dock is triggered through the
 * app's own `browser.toggle` seam (`PERCH_SCREEN=browser`, the View → Browser row's action); a plain
 * boot first gives the app-without-the-dock baseline on the same window, so the two frames are
 * directly comparable. A frame that does not move in luminance fails the row by name.
 *
 * The preview panel has no non-input trigger in this build: its only caller is the Files pane's
 * Preview button, and the bridge document token is page-only here (`dev.url` is unset, so crust does
 * not publish the dev handshake). That is recorded as a named block, never as a fake frame.
 */
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { bootSurface } from "./boot.ts";
import { landFrame } from "./frame-copy.ts";
import { frameStats } from "./luminance.ts";
import { png } from "./launcher.ts";
import { distinguishable, readWindowNumber, shotWindow } from "./native.ts";
import type { Surface } from "./surfaces.ts";
import type { Row } from "./util.ts";

const SETTLE_MS = 1800;

type BootOptions = {
	cache: string;
	worktree: string;
	name: string;
	env: Record<string, string>;
	captureMs: number;
	deadline?: number;
	track: (pid: number) => void;
	trackGroup: (pid: number) => void;
};

/** One offscreen boot that photographs the main window after the named seam, if any. */
async function captureBoot(
	options: BootOptions,
	seam: string | undefined,
	out: string,
	settleMs: number,
): Promise<{ main: number; error: string }> {
	let main = 0;
	const boot = await bootSurface({
		launcher: join(options.cache, "launcher.ts"),
		log: join(options.cache, "logs", `${options.name}.log`),
		pidFile: join(options.cache, "logs", `${options.name}.launcher.pid`),
		childFile: join(options.cache, "logs", `${options.name}.crust.pid`),
		home: join(options.cache, "home", options.name),
		worktree: options.worktree,
		frame: join(options.cache, "home", options.name, "webview.png"),
		env: { ...options.env, ...(seam ? { PERCH_SCREEN: seam } : {}) },
		captureMs: options.captureMs,
		deadline: options.deadline,
		native: true,
		track: options.track,
		trackGroup: options.trackGroup,
		whileUp: async (logText) => {
			main = readWindowNumber(logText, "main");
			if (main === 0) throw new Error("boot log has no `window main number` line");
			await Bun.sleep(settleMs);
			shotWindow(main, out);
			return "";
		},
	});
	const alive = await boot.close();
	return {
		main,
		error: boot.error || (alive.length ? `PROCESS LEFT: ${alive.join(", ")}` : ""),
	};
}

export type NativeShootOptions = {
	cache: string;
	preview: string;
	previewLabel?: string;
	worktree: string;
	surface: Surface;
	captureMs: number;
	deadline?: number;
	track: (pid: number) => void;
	trackGroup: (pid: number) => void;
};

export async function nativeShoot(options: NativeShootOptions): Promise<Row> {
	const { cache, preview, worktree, surface } = options;
	const mode = surface.nativeCapture;
	const name = `${surface.name.replace(/\s+/g, "-")}-${surface.theme}`;
	const frames = join(cache, "home", name, "Library", "Caches", "perch-capture");
	mkdirSync(frames, { recursive: true });
	const baselinePath = join(frames, `${name}.baseline.png`);
	const targetPath = join(frames, `${name}.png`);
	const env: Record<string, string> = {
		PERCH_THEME: surface.theme,
		PERCH_ACCENT: surface.accent ?? "green",
	};
	if (mode !== "browser") {
		// Preview's only caller is a page function reachable from the Files pane, and this build
		// publishes no dev-handshake token (`dev.url` is unset), so there is no non-input trigger.
		return row(
			surface,
			`native-panel: preview needs the page's document token; dev.url is unset so crust publishes no dev handshake, and the only caller of preview.show is the Files pane's Preview button`,
		);
	}
	const common = { cache, worktree, env, captureMs: options.captureMs, deadline: options.deadline };
	const screen = mode === "browser" ? "browser" : undefined;
	const base = await captureBoot(
		{ ...common, name: `${name}-base`, track: options.track, trackGroup: options.trackGroup },
		undefined,
		baselinePath,
		800,
	);
	if (base.error) return row(surface, base.error);
	const target = await captureBoot(
		{ ...common, name, track: options.track, trackGroup: options.trackGroup },
		screen,
		targetPath,
		SETTLE_MS,
	);
	if (target.error) return row(surface, target.error);
	const baseline = await frameStats(baselinePath);
	const stats = await frameStats(targetPath);
	if (!distinguishable(baseline, stats)) {
		return row(
			surface,
			`capture failed: ${surface.name} indistinguishable from the app without it (baseline median ${baseline.median} mean ${baseline.mean}; target median ${stats.median} mean ${stats.mean})`,
		);
	}
	const meta = png(targetPath);
	if (!meta) return row(surface, "capture failed: screencapture wrote no PNG");
	const destination = join(preview, surface.out);
	const label = `${options.previewLabel ?? "docs/design/preview"}/${surface.out}`;
	try {
		const landed = landFrame(targetPath, destination);
		return {
			surface: surface.name,
			theme: surface.theme,
			accent: surface.accent ?? "green",
			path: label,
			dest: destination,
			bytes: String(landed.bytes),
			dims: `${meta.width}x${meta.height}`,
			evidence: `native ${mode} window ${target.main} | baseline median ${baseline.median} mean ${baseline.mean} | target median ${stats.median} mean ${stats.mean} | screencapture -l ${target.main}`,
			luminance: stats.median,
			hash: landed.hash,
		};
	} catch (error) {
		return row(surface, `copy failed: ${error instanceof Error ? error.message : String(error)}`);
	}
}

function row(surface: Surface, evidence: string): Row {
	return {
		surface: surface.name,
		theme: surface.theme,
		accent: surface.accent ?? "green",
		path: "—",
		bytes: "—",
		dims: "—",
		evidence,
	};
}
