// The composer's overflow menu: everything that used to be a box in the bar lives
// here, each row with the chord that also reaches it. One focus trap, Escape closes.

import { DEFAULT_CHORDS } from "./keymap-catalog.js";
import { formatChord } from "./keymap-glyphs.js";

const MODE_CHORD = () => formatChord(DEFAULT_CHORDS.cycleMode);
const PALETTE_CHORD = () => formatChord(DEFAULT_CHORDS.palette);

function el(doc, tag, cls, text) {
	const node = doc.createElement(tag);
	if (cls) node.className = cls;
	if (text != null) node.textContent = text;
	return node;
}

/** Walk children instead of querySelectorAll so the minimal test DOM works too. */
function rowButtons(node, out = []) {
	for (const kid of node?.children ?? []) {
		if (kid.className?.split?.(/\s+/).includes("composer-menu-row")) out.push(kid);
		rowButtons(kid, out);
	}
	return out;
}

export function mount(doc, ctx, { menu, overflow, pick, mode }) {
	const specs = [
		...mode.rows().map((row) => ({ ...row, chord: MODE_CHORD })),
		{
			id: "attach",
			label: "Attach image",
			detail: "Stage a PNG, JPEG, GIF or WebP",
			chord: PALETTE_CHORD,
			choose: () => pick?.click?.(),
		},
		{
			id: "snippets",
			label: "Snippets",
			detail: "Insert a saved prompt",
			chord: PALETTE_CHORD,
			choose: () => ctx.command?.("snippets.open"),
		},
	];

	let isOpen = false;
	let nodes = [];

	function draw() {
		nodes = specs.map((spec) => {
			const button = el(doc, "button", "composer-menu-row");
			button.type = "button";
			button.setAttribute("role", "menuitem");
			if (spec.pressed) button.setAttribute("aria-pressed", String(spec.pressed()));
			const label = el(doc, "span", "composer-menu-label", spec.label);
			const chord = el(doc, "span", "composer-menu-chord", spec.chord());
			button.append(label, chord);
			if (spec.detail) {
				button.title = spec.detail;
				button.setAttribute("aria-label", `${spec.label} — ${spec.detail}`);
			}
			button.addEventListener("click", () => {
				spec.choose?.();
				hide();
			});
			return button;
		});
		if (menu.replaceChildren) menu.replaceChildren(...nodes);
	}

	function show() {
		if (isOpen) return;
		draw();
		isOpen = true;
		menu.hidden = false;
		overflow?.setAttribute?.("aria-expanded", "true");
		nodes[0]?.focus?.();
	}

	function hide() {
		if (!isOpen) return;
		isOpen = false;
		menu.hidden = true;
		overflow?.setAttribute?.("aria-expanded", "false");
		overflow?.focus?.();
	}

	function onKey(ev) {
		if (ev?.key === "Escape") {
			ev.preventDefault?.();
			hide();
			return;
		}
		if (ev?.key !== "Tab") return;
		const buttons = rowButtons(menu);
		if (buttons.length === 0) return;
		const first = buttons[0];
		const last = buttons[buttons.length - 1];
		const active = ev.target ?? nodes[0];
		if (ev.shiftKey && (active === first || !buttons.includes(active))) {
			ev.preventDefault?.();
			last.focus?.();
		} else if (!ev.shiftKey && (active === last || !buttons.includes(active))) {
			ev.preventDefault?.();
			first.focus?.();
		}
	}

	overflow?.addEventListener?.("click", () => (isOpen ? hide() : show()));
	menu?.addEventListener?.("keydown", onKey);
	draw();
	return {
		menu,
		specs: specs.map(({ id, label, detail, chord, pressed }) => ({
			id, label, detail, chord: chord(), pressed,
		})),
		nodes: () => nodes,
		show,
		hide,
		isOpen: () => isOpen,
	};
}
