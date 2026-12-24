import { landFrame, contentFailure } from "./frame-copy.ts";
import { writeFileSync, readFileSync } from "node:fs";
import { themeSurface, themeSurfaceOk } from "./luminance.ts";
import { NATIVE_PANEL, type Surface } from "./surfaces.ts";
import { READY_MISSING } from "../../public/ui/capture-action.js";
import type { Row } from "./util.ts";

/** A declared row for a native surface: it has no webview frame and writes no file. */
export function nativeRow(surface: Surface): Row | null {
	if (!surface.nativePanel && surface.nativeCapture !== "preview") return null;
	return {
		surface: surface.name,
		theme: surface.theme,
		accent: surface.accent ?? "green",
		path: "—",
		bytes: "—",
		dims: "—",
		evidence: `${NATIVE_PANEL} ${surface.nativePanel ?? surface.noSeam ?? "native preview never paints offscreen"}`,
	};
}

/** PNG dimensions from the IHDR chunk. */
export function frameDims(buf: Buffer): string {
	if (buf.length < 24) return "—";
	return `${buf.readUInt32BE(16)}x${buf.readUInt32BE(20)}`;
}

/** Copy a capture cache frame to its destination, then prove and theme-check the landed bytes. */
export async function landRow(
	surface: Surface,
	cachePath: string,
	dest: string,
): Promise<{ row?: Row; failure?: string }> {
	let landed: { bytes: number; hash: string };
	try {
		landed = landFrame(cachePath, dest);
	} catch (e) {
		return { failure: `${surface.name}:${surface.theme}: ${e instanceof Error ? e.message : String(e)}` };
	}
	const blank = await contentFailure(dest);
	if (blank) {
		return { failure: `${surface.name}:${surface.theme}: ${blank}` };
	}
	let luminance: number | undefined;
	if (!surface.themeInvariant) {
		try {
			const sampled = await themeSurface(dest, surface.theme);
			luminance = sampled.median;
			if (!themeSurfaceOk(surface.theme, sampled)) {
				const expected = surface.theme === "light" ? ">= 80" : "<= 60";
				return {
					failure: `${surface.name}:${surface.theme}: theme-pixel measured median ${sampled.median} · mean ${sampled.mean}, expected ${expected}`,
				};
			}
		} catch (e) {
			return { failure: `${surface.name}:${surface.theme}: theme-pixel unreadable (${String(e)})` };
		}
	}
	return {
		row: {
			surface: surface.name,
			theme: surface.theme,
			accent: surface.accent ?? "green",
			path: dest,
			dest,
			bytes: String(landed.bytes),
			dims: frameDims(Buffer.from(await Bun.file(cachePath).arrayBuffer())),
			evidence: `pixel ${surface.theme} median ${luminance ?? "—"}`,
			hash: landed.hash,
			luminance,
		},
	};
}

/** Wait for the app's probe seam to write a non-empty frame, or throw after the budget. */
export async function waitForSeamFrame(
	cachePath: string,
	app: {
		console: () => Promise<{ entries?: Array<{ args?: unknown[] }> }>;
	},
	timeoutMs: number,
): Promise<number> {
	const until = Date.now() + Math.max(1000, timeoutMs);
	let bytes = 0;
	let wrote = false;
	let namedFailure = "";
	while (Date.now() < until && !(bytes > 1024) && !namedFailure) {
		try {
			bytes = readFileSync(cachePath).length;
		} catch {
			bytes = 0;
		}
		try {
			const res = await app.console();
			const entries = res.entries ?? [];
			for (const entry of entries) {
				const text = JSON.stringify(entry.args ?? []);
				if (text.includes("capture wrote")) wrote = true;
				// The page logs this exact name when a declared selector never lands. Fail
				// here and now, with the selector in the message, instead of waiting out the
				// frame budget and reporting a generic timeout over a missing picture.
				const at = text.indexOf(READY_MISSING);
				if (at >= 0) {
					const rest = text.slice(at);
					const end = rest.indexOf('"', 1);
					namedFailure = end < 0 ? rest : rest.slice(0, end);
					break;
				}
			}
		} catch {}
		if (namedFailure) break;
		await new Promise((r) => setTimeout(r, 250));
	}
	if (namedFailure) throw new Error(namedFailure);
	if (bytes <= 1024) throw new Error(`seam frame never landed (${bytes} bytes)`);
	return bytes;
}
