/**
 * One surface × theme frame: launch offscreen, capture the webview, then prove the
 * theme from pixels. A mislabelled frame is rejected before it reaches the preview dir.
 */
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { bootSurface, png, type Boot } from "./boot.ts";
import { convergenceFailure, requiredDispatches } from "./boot-wait.ts";
import { seamEvidence } from "./evidence.ts";
import { landFrame, type Landed } from "./frame-copy.ts";
import { OFF_SPACE, offActiveSpace } from "./failure.ts";
import { themeSurface, themeSurfaceOk, type ThemeSurface } from "./luminance.ts";
import { readMetrics } from "./metrics.ts";
import { nativeShoot } from "./native-shot.ts";
import { NATIVE_PANEL, type Surface } from "./surfaces.ts";
import type { Row } from "./util.ts";

const slug = (name: string) => name.replace(/\s+/g, "-");

export type ShootOptions = {
	cache: string;
	preview: string;
	worktree: string;
	surface: Surface;
	actions: (name: string) => string[];
	track: (pid: number) => void;
	trackGroup: (pid: number) => void;
	/** Hard deadline shared by all attempts of this surface. */
	deadline?: number;
	/** Where frames land when a verification run redirects the preview dir. */
	previewLabel?: string;
};

export async function shoot(options: ShootOptions): Promise<Row> {
	const { cache, preview, worktree, surface, actions } = options;
	if (surface.nativePanel) {
		return {
			surface: surface.name,
			theme: surface.theme,
			accent: surface.accent ?? "green",
			path: "—",
			bytes: "—",
			dims: "—",
			evidence: `${NATIVE_PANEL} ${surface.nativePanel}`,
		};
	}
	if (surface.nativeCapture) {
		return nativeShoot({
			cache,
			preview,
			previewLabel: options.previewLabel,
			worktree,
			surface,
			captureMs: surface.captureMs,
			deadline: options.deadline,
			track: options.track,
			trackGroup: options.trackGroup,
		});
	}
	const parked = surface.screen ? actions(surface.screen) : [];
	// Home's welcome screen is real even though `screenActions("home")` parks nothing.
	const noSeam =
		Boolean(surface.screen) && parked.length === 0 && !surface.seed && surface.name !== "home";
	const reason = `no-seam: ${surface.noSeam ?? `screenActions("${surface.screen}") parks no action`}`;
	if (noSeam) return row(surface, reason);

	const name = `${slug(surface.name)}-${surface.theme}`;
	const home = join(cache, "home", name);
	const frames = join(home, "Library", "Caches", "perch-capture");
	mkdirSync(frames, { recursive: true });
	const frame = join(frames, `${name}.png`);
	const env: Record<string, string> = {
		PERCH_THEME: surface.theme,
		PERCH_ACCENT: surface.accent ?? "green",
	};
	if (surface.screen) env.PERCH_SCREEN = surface.screen;
	if (surface.seed) env.PERCH_SEED_SESSION = surface.seed;
	const required = requiredDispatches(parked, surface.seed);
	// The pick seam must resolve against this launch's worktree, never a native panel.
	if (surface.pickDir) env.PERCH_PICK_DIR = worktree;
	const boot: Boot = await bootSurface({
		launcher: join(cache, "launcher.ts"),
		log: join(cache, "logs", `${name}.log`),
		pidFile: join(cache, "logs", `${name}.launcher.pid`),
		childFile: join(cache, "logs", `${name}.crust.pid`),
		home,
		worktree,
		frame,
		env,
		captureMs: surface.captureMs,
		deadline: options.deadline,
		required,
		track: options.track,
		trackGroup: options.trackGroup,
	});
	const alive = await boot.close();
	const space = offActiveSpace(boot.logText) ? `${OFF_SPACE} | ` : "";
	if (boot.error) {
		// The attempt wrapper prints the one progress line; this row carries the reason.
		const evidence =
			boot.error.startsWith("boot timeout:") || boot.error.startsWith("space ")
				? boot.error
				: `page error: ${boot.error}`;
		return row(surface, `${space}${evidence}`);
	}
	// A two-session surface must not report a frame taken before both opens landed.
	const convergence = convergenceFailure(boot.logText, required);
	if (convergence) return row(surface, `convergence: ${convergence}`);
	const shot = await png(frame);
	const metrics = readMetrics(boot.logText);
	const seam = surface.seed ? ["session.select", ...parked] : parked;
	let evidence = seamEvidence(boot, seam, surface.seed, shot ? frame : undefined);
	if (alive.length) evidence += ` | PROCESS LEFT: ${alive.join(", ")}`;
	// A transient frontmost change is the human moving apps, not this capture taking focus.
	if (boot.logText.includes("needs-activation"))
		return row(surface, "needs-activation: capture would take focus");
	if (!shot)
		return row(
			surface,
			`${space}capture failed: window.capture answered no png | ${noSeam ? `${reason} | ` : ""}${evidence || "no seam lines"}`,
		);

	let sampled: ThemeSurface;
	try {
		sampled = await themeSurface(frame, surface.theme);
	} catch (error) {
		return row(
			surface,
			`theme-pixel ${surface.name} ${surface.theme}: unreadable frame (${String(error)})`,
		);
	}
	const luminance = sampled.median;
	if (!themeSurfaceOk(surface.theme, sampled)) {
		const expected = surface.theme === "light" ? ">= 80" : "<= 60";
		return {
			...row(
				surface,
				`theme-pixel ${surface.name} ${surface.theme}: measured median ${luminance} · mean ${sampled.mean}, expected ${expected}`,
			),
			luminance,
		};
	}
	// The row must describe the file this run wrote, never the cache frame it read.
	const destination = join(preview, surface.out);
	const label = `${options.previewLabel ?? "docs/design/preview"}/${surface.out}`;
	let landed: Landed;
	try {
		landed = landFrame(frame, destination);
	} catch (error) {
		return row(
			surface,
			`${space}copy failed: ${error instanceof Error ? error.message : String(error)}`,
		);
	}
	return {
		surface: surface.name,
		theme: surface.theme,
		accent: surface.accent ?? "green",
		path: label,
		dest: destination,
		bytes: String(landed.bytes),
		dims: `${shot.width}x${shot.height}`,
		// A passing gate is reported as `pixel …`; `theme-pixel …` names a failure only.
		evidence: `${noSeam ? `${reason} | ` : ""}${evidence} | pixel ${surface.theme} median ${luminance} mean ${sampled.mean}`,
		luminance,
		hash: landed.hash,
		metrics,
	};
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
