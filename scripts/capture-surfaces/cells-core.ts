import { landFrame } from "./frame-copy.ts";
import { themeSurface, themeSurfaceOk } from "./luminance.ts";
import { NATIVE_PANEL, type Surface } from "./surfaces.ts";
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
