/** Render the app's own page modules through the repo's minimal test DOM. */
import { all, has, make, textNode, textOf } from "../../public/ui/test-dom.js";
import { mountView } from "../../public/ui/sidebar-view.js";
import { mountPins } from "../../public/ui/sidebar-pins.js";
import { mountArchive } from "../../public/ui/sidebar-archive.js";
import { buildItem } from "../../public/ui/transcript-items.js";
import { sessionSub } from "../../public/ui/session-sub.js";
import { projectLabel } from "../../public/ui/header-facts.js";
import { createPageZoom } from "../../public/ui/page-zoom.js";
import { mount as mountSettings } from "../../public/ui/settings.js";

function withDocument<T>(fn: () => T): T {
	const saved = globalThis.document;
	(globalThis as { document: unknown }).document = { createElement: make, createTextNode: textNode };
	try {
		return fn();
	} finally {
		(globalThis as { document: unknown }).document = saved;
	}
}

/** Five rail chips, in frame order, rendered by their own mounts. */
export function chipLabels(): string[] {
	return withDocument(() => {
		const view = mountView("all", () => {});
		const pins = make("div");
		mountPins(pins, () => {});
		const archive = make("div");
		mountArchive(archive, () => {}, null);
		return [
			...all(view.element, "session-view-segment"),
			...all(pins, "session-pin-chip"),
			...all(archive, "session-archive-chip"),
		].map(textOf);
	});
}

/** Role labels rendered by the transcript item builders. */
export function roleLabels(): { user: string; assistant: string } {
	return withDocument(() => {
		const labelOf = (item: { kind: string; text: string }) => {
			const rec = buildItem(item);
			return textOf((rec.node.children as Array<{ className?: string }>).find((kid) => has(kid, "tr-label"))!);
		};
		return { user: labelOf({ kind: "user", text: "x" }), assistant: labelOf({ kind: "assistant", text: "x" }) };
	});
}

/** Both labels for one capture worktree, with a fixed clock. */
export function projectLabels(worktree: string): { rail: string; header: string } {
	const now = Date.parse("2026-11-26T00:00:00Z");
	const session = { worktree, updatedAt: now };
	return { rail: sessionSub(session, now), header: projectLabel(session) };
}

/** The mounted Appearance row's live value and the root zoom style. */
export function zoom(): { value: string; root: string } {
	const appearance = make("section");
	appearance.id = "section-appearance";
	const doc = {
		documentElement: make("html"),
		getElementById: (id: string) => (id === "section-appearance" ? appearance : null),
		createElement: make,
		addEventListener() {},
		removeEventListener() {},
	};
	const win = { addEventListener() {}, removeEventListener() {} };
	const api = createPageZoom({ doc, win }).mount();
	const row = appearance.children[0] as { children: Array<{ textContent: string }> };
	return { value: row.children[1].textContent, root: String((doc.documentElement as { style: { zoom: string } }).style.zoom) };
}

/** Programmatic opens: the nav item each one marks, read from aria-current. */
export function settingsNav(sections: string[]): Array<{ section: string; label: string }> {
	return sections.map((section) => {
		const savedDocument = globalThis.document;
		const savedWindow = globalThis.window;
		let root = make("div");
		const doc = {
			createElement: make,
			activeElement: null,
			getElementById: (id: string) => {
				const walk = (node: { id?: string; children?: unknown[] }): unknown => {
					if (node.id === id) return node;
					for (const kid of node.children ?? []) {
						const hit = walk(kid as { id?: string; children?: unknown[] });
						if (hit) return hit;
					}
					return null;
				};
				return walk(root);
			},
		};
		(globalThis as { document: unknown }).document = doc;
		(globalThis as { window: unknown }).window = {};
		const listeners = new Set<(keys: string[]) => void>();
		const state = {
			settings: { baseUrl: "https://x.test/v1", model: "vendor/model", theme: "dark", keyStored: false },
			settingsSection: "",
			get(key: string) {
				return (this as unknown as Record<string, unknown>)[key];
			},
			set(key: string, value: unknown) {
				(this as unknown as Record<string, unknown>)[key] = value;
				for (const fn of [...listeners]) fn([key]);
			},
		};
		const ctx = {
			state,
			subscribe(fn: (keys: string[]) => void) {
				listeners.add(fn);
			},
			async command() {},
			async invoke() {},
		};
		try {
			root = make("div");
			mountSettings(root, ctx);
			state.set("settingsSection", section);
			const active = all(root, "settings-index-link").find(
				(node: { getAttribute: (name: string) => string | null }) => node.getAttribute("aria-current") === "true",
			);
			return { section, label: textOf(active) };
		} finally {
			(globalThis as { document: unknown }).document = savedDocument;
			(globalThis as { window: unknown }).window = savedWindow;
		}
	});
}
