// The queue strip: one row per pending prompt, above the composer. It never owns a draft,
// never cancels a turn, and only redraws from state or from a command's answer.
// Removing a row leaves one pending undo; the removed text and index go back to the backend
// on Undo, so restoring is real state, not a client copy. Nothing restores automatically.

import { failureSentence, mountPanelError } from "./panel-error.js";
import { keysInclude } from "./state-keys.js";

function button(label, cls, aria, onClick, inert = false) {
	const b = document.createElement("button");
	b.type = "button";
	b.className = cls;
	b.textContent = label;
	b.setAttribute("aria-label", aria);
	// A boundary move stays focusable so a keyboard user can land on it and hear its
	// state; JS refuses activation instead of dropping it from the tab order.
	if (inert) b.setAttribute("aria-disabled", "true");
	b.addEventListener("click", () => {
		if (!inert) void onClick();
	});
	return b;
}

function row(item, index, last, actions) {
	const li = document.createElement("li");
	li.className = "queue-row";
	const text = document.createElement("span");
	text.className = "queue-text";
	text.textContent = typeof item?.text === "string" ? item.text : "";
	const number = index + 1;
	const up = button(
		"↑",
		"queue-up",
		`Move queued prompt ${number} up`,
		() => actions.move(index, index - 1),
		index === 0,
	);
	const down = button(
		"↓",
		"queue-down",
		`Move queued prompt ${number} down`,
		() => actions.move(index, index + 1),
		last,
	);
	const steer = button("Steer", "queue-steer", `Steer queued prompt ${number}`, () => actions.steer(index));
	const x = button("×", "queue-remove", `Remove queued prompt ${number}`, () => actions.remove(index));
	li.append(text, up, down, steer, x);
	return li;
}

/** The one pending undo, drawn as a row with the removed text as its accessible name. */
function undoRow(actions) {
	const li = document.createElement("li");
	li.className = "queue-undo-row";
	li.append(button("Undo", "queue-undo", actions.undo().text, actions.restore));
	return li;
}

export function mount(root, ctx) {
	if (!root) return { draw() {} };
	const error = mountPanelError(root);
	// `role=list` restores semantics Safari drops on a flex <ul> (list-style: none).
	const list = document.createElement("ul");
	list.className = "queue-list";
	list.setAttribute("role", "list");
	root.setAttribute("aria-live", "polite");
	root.append(list);
	let undo = null;

	const onFailure = (sentence) => {
		error.show(sentence);
		root.hidden = false;
	};

	async function send(args) {
		const id = ctx.state?.get("activeId");
		if (!id) return undefined;
		error.clear();
		let answer;
		try {
			answer = await ctx.invoke("queue", { id, ...args }, { quiet: true, onFailure });
		} catch (cause) {
			onFailure(failureSentence("queue", cause));
			return undefined;
		}
		if (answer?.ok && Array.isArray(answer.items)) ctx.state.set("queue", answer.items);
		return answer;
	}

	const actions = {
		undo: () => undo,
		remove: (at) => {
			const text = (ctx.state?.get("queue") ?? [])[at]?.text;
			// A second removal replaces the first; only the last one is kept.
			if (typeof text === "string") undo = { at, text };
			return send({ op: "remove", at });
		},
		restore: async () => {
			if (!undo) return;
			const pending = undo;
			undo = null;
			draw();
			const answer = await send({ op: "restore", at: pending.at, text: pending.text });
			if (!answer?.ok) undo = pending; // keep it so the person can retry
			draw();
		},
		move: (from, to) => send({ op: "move", from, to }),
		steer: (at) => send({ op: "steer", at }),
	};

	function draw() {
		const items = ctx.state?.get("queue") ?? [];
		root.hidden = items.length === 0 && !undo && !error.refused;
		const rows = items.map((item, index) => row(item, index, index === items.length - 1, actions));
		if (undo) rows.push(undoRow(actions));
		list.replaceChildren(...rows);
	}

	ctx.subscribe((keys) => {
		// A turn boundary expires the pending undo; removing/restoring only emits "queue".
		if (keysInclude(keys, "turn")) undo = null;
		if (
			keysInclude(keys, "queue") ||
			keysInclude(keys, "activeId") ||
			keysInclude(keys, "turn")
		)
			draw();
	});
	draw();
	return { draw, ...actions };
}
