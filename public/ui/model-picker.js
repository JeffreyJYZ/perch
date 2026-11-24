// Model picker. The list is always the backend's own `model.list` answer, fetched
// on open; nothing is hardcoded here. Favorites and recents are short lists saved
// through settings.save; they render above the full list, which is never hidden.

import { groupHead, modelRow, noMatch } from "./model-picker-rows.js";
import { statusRow, PENDING_LINE, EMPTY_LINE } from "./model-picker-status.js";
import { currentLabels, mountVariant } from "./model-variant.js";
import { ensurePaletteStyles } from "./palette-sheet.js";
export { PENDING_LINE, EMPTY_LINE };

export const FAVORITE_LABEL = "Favorites";
export const RECENT_LABEL = "Recent";
export const RECENT_CAP = 3;

function el(tag, cls, text) {
	const node = document.createElement(tag);
	if (cls) node.className = cls;
	if (text !== undefined) node.textContent = text;
	return node;
}

export function mount(host, ctx) {
	// One overlay sheet for the palette and this picker; the link is idempotent.
	ensurePaletteStyles(globalThis.document);
	const dialog = el("div", "pick-dialog");
	dialog.setAttribute("role", "dialog");
	dialog.setAttribute("aria-modal", "true");
	dialog.setAttribute("aria-label", "Choose a model");
	const input = el("input", "pick-input");
	input.type = "search";
	input.placeholder = "Filter provider/model ids";
	input.setAttribute("role", "combobox");
	input.setAttribute("aria-label", "Filter models");
	input.setAttribute("aria-autocomplete", "list");
	input.setAttribute("aria-expanded", "false");
	const list = el("div", "pick-list");
	list.id = "model-list";
	list.setAttribute("role", "listbox");
	list.setAttribute("aria-label", "Available models");
	input.setAttribute("aria-controls", list.id);
	const variant = mountVariant(ctx, () => draw(), () => input.focus?.());
	dialog.append(input, variant.row, list);
	host.append(dialog);
	host.hidden = true;

	let entries = [], shown = [], favorites = [], recents = [], enabled = null;
	let rowEls = [], entryOf = [], selected = 0, loaded = false, phase = "idle", failure = "";

	function ids(value) {
		return Array.isArray(value) ? [...new Set(value.filter((id) => typeof id === "string" && id))] : [];
	}
	function mark() {
		rowEls.forEach((row, index) => {
			const on = index === selected;
			// Same left-edge bar the palette uses, so both overlays state the same thing.
			row.className = on
				? "pick-row pick-model pick-active pick-accent-bar"
				: "pick-row pick-model";
			row.setAttribute("aria-selected", String(on));
		});
		input.setAttribute("aria-activedescendant", rowEls[selected]?.id ?? "");
	}
	function push(entry, nodes) {
		if (!entry) return;
		const node = modelRow(entry, {
			starred: favorites.includes(entry.id),
			labels: entry.current ? currentLabels(variant.variant()) : [],
			onStar: () => toggleFavorite(entry.id),
			onPick: () => {
				selected = rowEls.indexOf(node);
				mark();
				save();
			},
			onEscape,
		});
		node.id = `model-row-${rowEls.length}`;
		rowEls.push(node);
		entryOf.push(entry);
		nodes.push(node);
	}
	function section(label, wanted, nodes) {
		const here = wanted.filter((id) => shown.some((entry) => entry.id === id));
		if (!here.length) return;
		nodes.push(groupHead(label));
		for (const id of here) push(entries.find((candidate) => candidate.id === id), nodes);
	}
	function draw() {
		// Status rows live in the list but never in rowEls: they are not options.
		selected = 0;
		rowEls = [];
		entryOf = [];
		const nodes = [];
		if (phase === "pending") nodes.push(statusRow("pick-pending", PENDING_LINE));
		else if (phase === "empty") nodes.push(statusRow("pick-empty", EMPTY_LINE));
		else if (phase === "error") nodes.push(statusRow("pick-error", failure, () => void load()));
		else {
			const query = input.value;
			const needle = query.toLowerCase();
			// With an empty query the picker lists only enabled models. Typing an id
			// deliberately widens the search, so a disabled id is never unreachable.
			shown = entries.filter(
				(entry) => entry.id.toLowerCase().includes(needle) && (needle !== "" || enabled === null || enabled.includes(entry.id)),
			);
			section(FAVORITE_LABEL, favorites, nodes);
			section(RECENT_LABEL, recents.filter((id) => !favorites.includes(id)), nodes);
			for (const entry of shown) push(entry, nodes);
			// An unmatched filter says so; with no filter there is nothing enabled to show.
			if (!shown.length) {
				nodes.push(query.trim() ? noMatch(query) : statusRow("pick-empty", EMPTY_LINE));
			}
		}
		list.replaceChildren(...nodes);
		mark();
	}
	async function load() {
		if (!loaded) {
			const settings = ctx.state.get("settings") ?? {};
			favorites = ids(settings.favoriteModels);
			recents = ids(settings.recentModels).slice(0, RECENT_CAP);
			loaded = true;
		}
		// Re-read on every open: a settings save can narrow the list during this session.
		const current = ctx.state.get("settings") ?? {};
		enabled = Array.isArray(current.enabledModels) ? current.enabledModels : null;
		phase = "pending";
		draw();
		const models = await ctx.invoke("model.list", {}, {
			quiet: true,
			onFailure: (sentence) => {
				failure = sentence;
				phase = "error";
				ctx.settingsNote?.(sentence);
				draw();
			},
		});
		if (phase === "error") return;
		entries = Array.isArray(models)
			? models
					.filter((model) => model && typeof model.id === "string")
					.map((model) => ({ id: model.id, current: model.id === ctx.state.get("settings")?.model }))
			: [];
		phase = entries.length ? "ready" : "empty";
		draw();
	}
	function close() {
		if (host.hidden) return;
		host.hidden = true;
		input.setAttribute("aria-expanded", "false");
		input.value = "";
		document.getElementById("prompt")?.focus?.();
	}
	// Escape is a dialog-level close request, not an input shortcut: after arrowing
	// focus may sit on a row or its star, so the container catches every bubble.
	function onEscape(event) {
		if (host.hidden || event.key !== "Escape") return;
		event.preventDefault?.();
		close();
	}
	dialog.addEventListener("keydown", onEscape);
	function toggleFavorite(id) {
		favorites = favorites.includes(id) ? favorites.filter((old) => old !== id) : [...favorites, id];
		void ctx.command("settings.save", { favoriteModels: favorites });
		draw();
	}
	function save() {
		const id = entryOf[selected]?.id;
		if (!id) return;
		recents = [id, ...recents.filter((old) => old !== id)].slice(0, RECENT_CAP);
		close();
		void ctx.command("settings.save", { model: id, recentModels: recents });
	}
	input.addEventListener("keydown", onEscape);
	input.addEventListener("input", draw);
	input.addEventListener("keydown", (event) => {
		if (event.key === "ArrowDown" || event.key === "ArrowUp") {
			event.preventDefault?.();
			if (rowEls.length) {
				// Traverse every rendered option: favorites, recents, then the full list.
				const step = event.key === "ArrowDown" ? 1 : -1;
				selected = (selected + step + rowEls.length) % rowEls.length;
				mark();
			}
		} else if (event.key === "Enter") {
			event.preventDefault?.();
			save();
		} else if (event.key === "Tab") {
			event.preventDefault?.();
			variant.focus();
		}
	});
	function open() {
		input.value = "";
		host.hidden = false;
		input.setAttribute("aria-expanded", "true");
		variant.refresh();
		input.focus?.();
		void load();
	}
	return { open, close, isOpen: () => !host.hidden, rows: () => rowEls.slice(), input, variant };
}
