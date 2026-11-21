// Shared view state. Mounted first so every other page module can render from
// `ctx.state` alone. No DOM, no bridge calls — only the event fold lives here.

import { keysInclude } from "./state-keys.js";

const EMPTY = {
	sessions: [],
	activeId: null,
	items: [],
	cursor: 0,
	turn: "idle",
	approval: null,
	settings: null,
	models: [],
	streamLine: "",
	usage: null,
	queue: [],
	question: null,
	error: "",
};

function fold(data, event) {
	if (!event || !Number.isFinite(event.seq)) return [];
	data.cursor = Math.max(data.cursor, event.seq);
	switch (event.type) {
		case "item":
			data.items.push(event.item);
			data.openItem = event.item;
			data.streamLine = "";
			return ["items", "cursor", "streamLine"];
		case "delta": {
			let owner = data.owners.get(event.id);
			if (!owner) {
				const tail = data.items[data.items.length - 1];
				owner =
					tail === data.openItem && (tail?.kind === "assistant" || tail?.kind === "reasoning")
						? tail
						: null;
				if (!owner) {
					owner = { kind: "assistant", text: "" };
					data.items.push(owner);
					data.openItem = owner;
				}
				data.owners.set(event.id, owner);
			}
			owner.text += typeof event.text === "string" ? event.text : "";
			data.streamLine = typeof event.text === "string" ? event.text : "";
			return ["items", "cursor", "streamLine"];
		}
		case "status":
			data.turn = event.turn;
			if (event.turn === "idle") {
				data.openItem = null;
				data.owners.clear();
				data.streamLine = "";
			}
			return ["turn", "cursor", "streamLine"];
		case "permission":
			data.approval = event.request;
			return ["approval", "cursor"];
		case "permission-resolved":
			if (data.approval?.id === event.id) data.approval = null;
			return ["approval", "cursor"];
		case "usage":
			data.usage = event.usage ?? null;
			return ["usage", "cursor"];
		case "queue":
			data.queue = Array.isArray(event.items) ? event.items.slice() : [];
			return ["queue", "cursor"];
		case "note":
			data.items.push({ kind: "note", text: String(event.text ?? "") });
			return ["items", "cursor"];
		case "question":
			data.question = event.question && typeof event.question === "object" ? event.question : null;
			return ["question", "cursor"];
		case "question-resolved":
			data.question = null;
			return ["question", "cursor"];
		default:
			return ["cursor"];
	}
}

export function mount(root, ctx) {
	const data = { ...EMPTY, items: [], owners: new Map(), openItem: null };
	const listeners = new Set();
	const notify = (keys) => {
		ctx.emit?.(keys);
		for (const fn of Array.from(listeners)) fn(keys);
	};

	ctx.state = Object.assign(data, {
		// No key returns the live store: lanes that read `ctx.state.items` and lanes
		// that call `ctx.state.get("items")` both see the same fields.
		get: (key) => (key === undefined ? data : data[key]),
		set(key, value) {
			if (data[key] === value) return;
			data[key] = value;
			notify([key]);
		},
		patch(values) {
			const changed = [];
			for (const [key, value] of Object.entries(values)) {
				if (data[key] !== value) {
					data[key] = value;
					changed.push(key);
				}
			}
			if (changed.length) notify(changed);
		},
		apply(event) {
			notify(fold(data, event));
		},
		applyEvents(events) {
			const keys = new Set();
			for (const event of events) for (const key of fold(data, event)) keys.add(key);
			if (keys.size) notify(Array.from(keys));
		},
		reset(items = [], cursor = 0) {
			data.items = items.slice();
			data.cursor = cursor;
			data.turn = "idle";
			data.approval = null;
			data.openItem = null;
			data.owners.clear();
			data.streamLine = "";
			data.usage = null;
			data.queue = [];
			data.question = null;
			notify(["items", "cursor", "turn", "approval", "streamLine", "usage", "queue", "question"]);
		},
		snapshot: () => ({ ...data }),
	});

	ctx.subscribe((keys) => {
		// An emitter may redraw without naming keys (`emit()`); that is a full redraw, not an error.
		if (keysInclude(keys, "error") && data.error) root.setAttribute("data-error", data.error);
		else if (keysInclude(keys, "error")) root.removeAttribute("data-error");
	});
	return ctx.state;
}
