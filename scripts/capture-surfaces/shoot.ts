/**
 * One surface × theme frame: launch offscreen, capture the webview, then prove the
 * theme from pixels. A mislabelled frame is rejected before it reaches the preview dir.
 */
import { copyFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { bootSurface, png, type Boot } from "./boot.ts";
import { seamEvidence } from "./evidence.ts";
import { medianLuminance, themeLuminanceOk } from "./luminance.ts";
import { readMetrics } from "./metrics.ts";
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
	const parked = surface.screen ? actions(surface.screen) : [];
	// Home's welcome screen is real even though `screenActions("home")` parks nothing.
	const noSeam = Boolean(surface.screen) && parked.length === 0 && !surface.seed && surface.name !== "home";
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
		track: options.track,
		trackGroup: options.trackGroup,
	});
	const alive = await boot.close();
	if (boot.error) {
		// Fail fast and say why: one line on stderr, one row, then the next surface.
		const evidence = boot.error.startsWith("boot timeout:")
			? boot.error
			: `page error: ${boot.error}`;
		console.error(`${surface.name} ${surface.theme}: ${evidence}`);
		return row(surface, evidence);
	}
	const shot = await png(frame);
	const metrics = readMetrics(boot.logText);
	const seam = surface.seed ? ["session.select", ...parked] : parked;
	let evidence = seamEvidence(boot, seam, surface.seed, shot ? frame : undefined);
	if (alive.length) evidence += ` | PROCESS LEFT: ${alive.join(", ")}`;
	// A transient frontmost change is the human moving apps, not this capture taking focus.
	if (boot.logText.includes("needs-activation"))
		return row(surface, "needs-activation: capture would take focus");
	if (!shot) return row(surface, `${noSeam ? `${reason} | ` : ""}${evidence || "no frame; no seam lines"}`);

	let luminance: number;
	try {
		luminance = await medianLuminance(frame);
	} catch (error) {
		return row(surface, `theme-pixel ${surface.name} ${surface.theme}: unreadable frame (${String(error)})`);
	}
	if (!themeLuminanceOk(surface.theme, luminance)) {
		const expected = surface.theme === "light" ? ">= 80" : "<= 60";
		return {
			...row(surface, `theme-pixel ${surface.name} ${surface.theme}: measured luminance ${luminance}, expected ${expected}`),
			luminance,
		};
	}
	copyFileSync(frame, join(preview, surface.out));
	return {
		surface: surface.name,
		theme: surface.theme,
		accent: surface.accent ?? "green",
		path: `docs/design/preview/${surface.out}`,
		bytes: String(Bun.file(frame).size),
		dims: `${shot.width}x${shot.height}`,
		evidence: `${noSeam ? `${reason} | ` : ""}${evidence} | theme-pixel ${surface.theme} ${luminance}`,
		luminance,
		hash: shot.hash,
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
