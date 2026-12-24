// One 11px line above the composer textarea: `Goal · <text>` with Edit, Pause and
// Clear ghost controls. A paused goal still shows a `Paused` marker but sends no
// system line to the model. Edit swaps the line for a prefilled input (Enter saves,
// Escape cancels); with no goal the line is hidden. CSS is linked at runtime because
// index.html belongs to the app shell, not this lane.

import { isFullRedraw, keysInclude } from "./state-keys.js";

const LINK_ID = "goal-line-styles";
const GOAL_LINE = "goal-line";
const GOAL_EDIT = "goal-line-edit";
const GOAL_PAUSE = "goal-line-pause";
const GOAL_MARKER = "goal-line-paused";

function doc(root) {
	return root?.ownerDocument ?? globalThis.document;
}

function ensureStyles(document) {
	if (!document?.head || !document.createElement) return;
	if (typeof document.getElementById === "function" && document.getElementById(LINK_ID)) return;
	const link = document.createElement("link");
	link.id = LINK_ID;
	link.rel = "stylesheet";
	link.href = "/ui/goal-line.css";
	document.head.append(link);
}

function insertBefore(parent, node, ref) {
	if (typeof parent.insertBefore === "function") {
		parent.insertBefore(node, ref);
		return;
	}
	const kids = parent.children ?? [];
	const at = kids.indexOf(ref);
	kids.splice(at < 0 ? kids.length : at, 0, node);
	parent.children = kids;
}

function el(document, tag, cls, text) {
	const node = document.createElement(tag);
	node.className = cls;
	if (text != null) node.textContent = text;
	return node;
}

/**
 * `ctx.invoke(name, args)` reaches `session.goal`; the line reads the active
 * session's goal on mount and whenever the active id changes. The answer carries
 * `{ goal, paused }`, painted straight back into the marker and the Pause control.
 */
export function mount(root, ctx, textarea) {
	const document = doc(root);
	ensureStyles(document);
	const line = el(document, "div", GOAL_LINE);
	const label = el(document, "span", "goal-line-text");
	const marker = el(document, "span", GOAL_MARKER, "Paused");
	const edit = el(document, "button", "goal-line-btn", "Edit");
	const pause = el(document, "button", `goal-line-btn ${GOAL_PAUSE}`, "Pause");
	const clear = el(document, "button", "goal-line-btn", "Clear");
	const input = el(document, "input", GOAL_EDIT);
	input.type = "text";
	edit.type = "button";
	pause.type = "button";
	clear.type = "button";
	input.hidden = true;
	marker.hidden = true;
	line.append(label, marker, edit, pause, clear, input);
	const parent = textarea?.parentNode ?? root;
	if (parent) insertBefore(parent, line, textarea);

	const invoke = (name, args) => (typeof ctx.invoke === "function" ? ctx.invoke(name, args) : undefined);
	let current = null;
	let paused = false;

	function render(text, isPaused = false) {
		current = typeof text === "string" && text.length ? text : null;
		paused = current ? isPaused === true : false;
		line.hidden = !current;
		label.textContent = current ? `Goal · ${current}` : "";
		marker.hidden = !paused;
		pause.textContent = paused ? "Resume" : "Pause";
		pause.setAttribute?.("aria-pressed", String(paused));
		input.hidden = true;
		label.hidden = false;
		edit.hidden = false;
		pause.hidden = false;
		clear.hidden = false;
	}

	function beginEdit() {
		if (!current) return;
		input.value = current;
		input.hidden = false;
		label.hidden = true;
		marker.hidden = true;
		edit.hidden = true;
		pause.hidden = true;
		clear.hidden = true;
		input.focus?.();
	}

	async function refresh() {
		const id = ctx.state?.activeId;
		if (!id) {
			render(null);
			return;
		}
		try {
			const answer = await invoke("session.goal", { id, op: "get" });
			if (ctx.state?.activeId !== id) return; // a newer session won the race
			render(answer?.goal, answer?.paused);
		} catch {
			render(null);
		}
	}

	edit.addEventListener("click", beginEdit);
	pause.addEventListener("click", () => {
		const id = ctx.state?.activeId;
		if (!id || !current) return;
		const op = paused ? "resume" : "pause";
		Promise.resolve(invoke("session.goal", { id, op }))
			.then((answer) => render(answer?.goal ?? current, answer?.paused ?? !paused))
			.catch(() => render(current, paused));
	});
	clear.addEventListener("click", () => {
		const id = ctx.state?.activeId;
		if (!id) return;
		Promise.resolve(invoke("session.goal", { id, op: "clear" }))
			.then(() => render(null))
			.catch(() => render(current, paused));
	});
	input.addEventListener("keydown", (ev) => {
		if (ev.key === "Escape") {
			ev.preventDefault?.();
			render(current, paused);
		} else if (ev.key === "Enter") {
			ev.preventDefault?.();
			// IME-safe: an Enter that confirms a conversion must not save a partial goal.
			if (ev.isComposing || ev.keyCode === 229) return;
			const value = input.value.trim();
			if (!value) {
				render(current, paused);
				return;
			}
			const id = ctx.state?.activeId;
			if (!id) return;
			Promise.resolve(invoke("session.goal", { id, op: "set", text: value }))
				.then((answer) => render(answer?.goal ?? value, answer?.paused))
				.catch(() => render(current, paused));
		}
	});

	ctx.subscribe?.((keys) => {
		if (isFullRedraw(keys) || keysInclude(keys, "activeId")) void refresh();
	});
	void refresh();
	return { line, label, marker, edit, pause, clear, input };
}

export { GOAL_LINE, GOAL_EDIT, GOAL_PAUSE, GOAL_MARKER };
