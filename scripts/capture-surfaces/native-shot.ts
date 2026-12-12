import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { bootSurface } from "./boot.ts";
import { landFrame } from "./frame-copy.ts";
import { frameStats } from "./luminance.ts";
import { diffFrames } from "./native-diff.ts";
import { png } from "./launcher.ts";
import {
	type BootOptions,
	type BootResult,
	distinguishable,
	injectHoldDriver,
	readWindowNumber,
	restoreIndex,
	shotWindow,
	waitForDock,
	waitForHold,
	waitForRelease,
} from "./native.ts";
import {
	injectPreviewHoldDriver,
	waitForPreview,
} from "./native-preview.ts";
import type { Surface } from "./surfaces.ts";
import type { Row } from "./util.ts";
const SETTLE_MS = 1800;
const HOLD_SETTLE_MS = 1500;
const HOLD_WAIT_MS = 12_000;
const RELEASE_WAIT_MS = 3_000;
async function captureBoot(
	options: BootOptions,
	seam: string | undefined,
	out: string,
	settleMs: number,
	hold?: { marker: string; wait?: (log: string, timeoutMs: number) => Promise<{ ok: boolean; line: string }>; browserCapture?: boolean; targetPath?: string },
): Promise<BootResult> {
	let main = 0;
	let holdLine = "";
	const logPath = join(options.cache, "logs", `${options.name}.log`);
	const boot = await bootSurface({
		launcher: join(options.cache, "launcher.ts"),
		log: logPath,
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
			if (!hold) {
				await Bun.sleep(settleMs);
				shotWindow(main, out);
				return "";
			}
			const held = await waitForHold(logPath, HOLD_WAIT_MS);
			if (!held.ok) {
				throw new Error(held.line || `testing.hold never answered within ${HOLD_WAIT_MS}ms`);
			}
			holdLine = held.line;
			const surfaceWait = hold?.wait ?? waitForDock;
			const dock = await surfaceWait(logPath, HOLD_WAIT_MS);
			if (!dock.ok) {
				throw new Error(dock.line || `surface never opened within ${HOLD_WAIT_MS}ms`);
			}
			holdLine += ` | ${dock.line}`;
			await Bun.sleep(settleMs);
			if (hold.browserCapture) {
				const until = Date.now() + 10_000;
				while (!png(out) && Date.now() < until) await Bun.sleep(200);
				if (!png(out)) throw new Error("browser.capture wrote no PNG");
			} else {
				try {
					shotWindow(main, out);
				} finally {
					writeFileSync(hold.marker, "release\n");
				}
			}
			const released = await waitForRelease(logPath, RELEASE_WAIT_MS);
			holdLine += ` | ${released.line || "release unanswered"}`;
			return "";
		},
	});
	const alive = await boot.close();
	return {
		main,
		hold: holdLine,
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
	const env: Record<string, string> = { PERCH_THEME: surface.theme, PERCH_ACCENT: surface.accent ?? "green" };
	const common = { cache, worktree, env, captureMs: options.captureMs, deadline: options.deadline }; const screen = mode === "browser" ? "browser" : undefined; const base = await captureBoot(
		{ ...common, name: `${name}-base`, track: options.track, trackGroup: options.trackGroup },
		undefined,
		baselinePath,
		800,
	);
	if (base.error) return row(surface, base.error);
	const marker = join(cache, "home", name, "native-hold-release");
	const fixture = join(cache, "home", name, "preview-fixture.txt"); mkdirSync(join(cache, "home", name), { recursive: true }); writeFileSync(fixture, "preview fixture\n"); const previewFiles = [fixture];
const original =
		mode === "preview"
			? injectPreviewHoldDriver(worktree, marker, previewFiles)
			: injectHoldDriver(worktree, marker, "main", mode === "browser" ? targetPath : undefined);
	let target: BootResult;
	try {
		target = await captureBoot(
			{ ...common, name, track: options.track, trackGroup: options.trackGroup },
			screen,
			targetPath,
			mode === "preview" ? 4000 : HOLD_SETTLE_MS,
			{
				marker,
				wait: mode === "preview" ? waitForPreview : waitForDock,
				browserCapture: mode === "browser",
				targetPath: mode === "browser" ? targetPath : undefined,
			},
		);
	} finally {
		restoreIndex(worktree, original);
	}
	if (target.error) return row(surface, target.error);
	const baseline = await frameStats(baselinePath);
	const stats = await frameStats(targetPath);
	let previewDiff: { changed: number; total: number; bbox: { x: number; y: number; w: number; h: number } | null } | null = null;
	if (mode === "preview") {
		previewDiff = await diffFrames(baselinePath, targetPath);
		const diff = previewDiff;
		const bbox = diff.bbox;
		const panelSized = bbox !== null && bbox.w >= 50 && bbox.h >= 50 && diff.changed >= 1000;
		if (!panelSized) {
			if (surface.noSeam) return row(surface, `no-seam: ${surface.noSeam}`);
			return row(surface, `capture failed: ${surface.name} no panel-sized change (changed ${diff.changed}/${diff.total} px, threshold 8/255, bbox ${bbox ? `${bbox.w}x${bbox.h} at ${bbox.x},${bbox.y}` : "none"}; ${target.hold})`);
		}
	} else if (!distinguishable(baseline, stats)) {
		return row(
			surface,
			`capture failed: ${surface.name} indistinguishable from the app without it (baseline median ${baseline.median} mean ${baseline.mean}; target median ${stats.median} mean ${stats.mean}; ${target.hold})`,
		);
	}
	const meta = await png(targetPath);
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
			evidence: `native ${mode} window ${target.main} | ${target.hold} | baseline median ${baseline.median} mean ${baseline.mean} | target median ${stats.median} mean ${stats.mean}${previewDiff ? ` | changed ${previewDiff.changed}/${previewDiff.total} px (thr 8/255) bbox ${previewDiff.bbox ? `${previewDiff.bbox.w}x${previewDiff.bbox.h} at ${previewDiff.bbox.x},${previewDiff.bbox.y}` : "none"}` : ""} | ${mode === "browser" ? "browser.capture perch-browser" : `screencapture -l ${target.main}`}`,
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
