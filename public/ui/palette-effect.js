// Palette's backend-effect row. config.reload re-reads settings on the backend; here the page
// applies the returned view at once (theme, font size, page zoom, locale, tab layout) so a
// hand-edited settings.json takes effect without a restart. A refusal stays the backend's own
// sentence on the same note surface, never wrapped or rephrased.

import { apply as applyTheme, setLocale } from "./theme.js";
import { applyType } from "./settings-type.js";
import { applyTabStrip, tabStripOf } from "./tabs-modes.js";

/** Draw a one-line note through view state, the same surface the buttons use. */
function note(ctx, text) {
	const items = [...(ctx.state?.get?.("items") ?? []), { kind: "note", text }];
	ctx.state?.set?.("items", items);
}

/**
 * Apply the five appearance fields a reload answer carries. Each call is guarded so a bare
 * test page still draws its note; the real app has every DOM method these helpers reach for.
 */
export function applyLoadedSettings(settings) {
	if (!settings || typeof settings !== "object") return;
	try { applyTheme(settings.theme, settings.fontSize); } catch { /* bare test DOM */ }
	try { setLocale(settings.locale); } catch { /* bare test DOM */ }
	try { applyType(settings); } catch { /* no composer in a bare test DOM */ }
	try { applyTabStrip(tabStripOf(settings.tabStrip)); } catch { /* no strip mounted */ }
	// Page zoom is not persisted: re-assert the inline root zoom. A supplied zoom field wins so a
	// caller can force one; the grid clamp stays with page-zoom.js, which owns the zoom control.
	try {
		const root = globalThis.document?.documentElement;
		if (root?.style) {
			const zoom = settings.zoom ?? settings.pageZoom ?? root.style.zoom;
			if (typeof zoom === "string" || typeof zoom === "number") {
				root.style.zoom = String(zoom).endsWith("%") ? String(zoom) : `${zoom}%`;
			}
		}
	} catch { /* bare test DOM */ }
}

/** A backend command whose answer is a note; the answer's settings are applied before it. */
export async function runEffect(ctx, entry) {
	let answer;
	try {
		answer = await globalThis.window?.crust?.invoke?.(entry.effect);
	} catch (error) {
		note(ctx, error?.message ? String(error.message) : String(error));
		return;
	}
	if (!answer) return;
	applyLoadedSettings(answer.settings);
	if (answer.settings && typeof answer.settings === "object") {
		ctx.state?.set?.("settings", answer.settings);
	}
	const servers = typeof answer.servers === "number" ? answer.servers : 0;
	const skills = Array.isArray(answer.skills) ? answer.skills.length : 0;
	note(ctx, `Configuration reloaded: ${servers} MCP servers, ${skills} skills.`);
}
