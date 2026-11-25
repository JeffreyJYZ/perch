// Appearance — Rail tabs. Sessions is always on; Files and Sources toggle.
// Up/Down reorder the three rows and the rail itself follows through the state
// bus. Reduce motion lives in the motion lane's sibling file, one writer per file.

import { moveRailTab, normalizeRailTabs, setRailTabVisible } from "./sidebar-tabs.js";
import { mountAccentPicker } from "./settings-appearance-accent.js";
import { mountTabStripAppearance } from "./tabs-modes.js";

const LABELS = { sessions: "Sessions", files: "Files", sources: "Sources" };

function message(e) {
	return e == null ? "could not save" : typeof e === "string" ? e : e.message || String(e);
}

export function mountRailAppearance(ctx) {
	const section = document.createElement("section");
	section.className = "field settings-appearance";
	section.id = "section-appearance";
	const heading = document.createElement("h3");
	heading.className = "label";
	heading.textContent = "Appearance";
	section.append(heading);

	const group = document.createElement("div");
	group.className = "field settings-appearance-rail";
	group.id = "section-appearance-rail";
	const sub = document.createElement("h4");
	sub.className = "label";
	sub.textContent = "Rail tabs";
	const rows = document.createElement("div");
	rows.className = "appearance-rail-rows";
	const note = document.createElement("p");
	note.className = "control-note";
	note.setAttribute("aria-live", "polite");
	group.append(sub, rows, note);
	const accent = mountAccentPicker(ctx);
	section.append(group, mountTabStripAppearance(ctx).element, accent.element);

	let order = normalizeRailTabs(ctx.state?.settings?.railTabs ?? ctx.state?.get?.("settings")?.railTabs);

	function commit(next) {
		order = next;
		draw();
		note.textContent = "";
		try {
			void Promise.resolve(ctx.command("settings.save", { railTabs: next })).catch((e) => {
				note.textContent = "Rail tabs: " + message(e);
			});
		} catch (e) {
			note.textContent = "Rail tabs: " + message(e);
		}
	}

	const SVG_NS = "http://www.w3.org/2000/svg";
	const svgNode = (tag) =>
		typeof document.createElementNS === "function"
			? document.createElementNS(SVG_NS, tag)
			: document.createElement(tag);

	function arrow(id, index, delta) {
		const label = LABELS[id];
		const btn = document.createElement("button");
		btn.type = "button";
		btn.className = "appearance-rail-move";
		btn.setAttribute("aria-label", `Move ${label} ${delta < 0 ? "up" : "down"}`);
		btn.disabled = index + delta < 0 || index + delta >= order.length;
		const icon = svgNode("svg");
		icon.setAttribute("viewBox", "0 0 12 12");
		icon.setAttribute("aria-hidden", "true");
		icon.setAttribute("focusable", "false");
		const glyph = svgNode("path");
		glyph.setAttribute("d", delta < 0 ? "M6 2 10 8H2Z" : "M6 10 2 4h8Z");
		icon.append(glyph);
		btn.append(icon);
		btn.addEventListener("click", () => commit(moveRailTab(order, id, delta)));
		return btn;
	}

	function row(id, index) {
		const wrap = document.createElement("div");
		wrap.className = "appearance-rail-row";
		wrap.setAttribute("data-rail-tab", id);
		const check = document.createElement("input");
		check.type = "checkbox";
		check.id = `rail-visible-${id}`;
		check.checked = true;
		check.disabled = id === "sessions";
		check.setAttribute("aria-label", `Show ${LABELS[id]} rail tab`);
		check.addEventListener("change", () => commit(setRailTabVisible(order, id, check.checked)));
		const label = document.createElement("label");
		label.className = "field-label";
		label.setAttribute("for", check.id);
		label.textContent = LABELS[id] + (id === "sessions" ? " (always on)" : "");
		const moves = document.createElement("span");
		moves.className = "appearance-rail-moves";
		moves.append(arrow(id, index, -1), arrow(id, index, 1));
		wrap.append(check, label, moves);
		return wrap;
	}

	function draw() {
		// Keep a control's own interaction alive through a state echo.
		let node = globalThis.document?.activeElement;
		while (node) {
			if (node === rows) return;
			node = node.parent;
		}
		rows.replaceChildren(...order.map(row));
	}

	ctx.subscribe?.((keys) => {
		if (Array.isArray(keys) && !keys.includes("settings")) return;
		const next = normalizeRailTabs(ctx.state?.settings?.railTabs ?? ctx.state?.get?.("settings")?.railTabs);
		if (next.join("|") !== order.join("|")) {
			order = next;
			draw();
		}
	});
	draw();

	return {
		element: section,
		railGroup: group,
		read: () => ({ railTabs: [...order], ...accent.read() }),
		order: () => [...order],
		render(settings) {
			const next = normalizeRailTabs(settings?.railTabs);
			if (next.join("|") !== order.join("|")) {
				order = next;
				draw();
			}
			accent.render(settings);
		},
	};
}
