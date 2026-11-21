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

// A reasoning delta carries `${round}-r`; the plain id carries the answer. Routing by id is
// exact, while guessing from content would put whichever text arrived last in the wrong card.
function reasoningDelta(id) {
	return typeof id === "string" && id.endsWith("-r");
}

// A persisted item is the truth for its round: rewrite the draft of the same kind in place,
// so the answer never appears twice and the draft never sits beside its own record.
function settle(data, item) {
	const at = data.drafts.findIndex((draft) => draft.kind === item.kind);
	if (at < 0) return false;
	const draft = data.drafts[at];
	data.drafts.splice(at, 1);
	for (const [id, owner] of data.owners) if (owner === draft) data.owners.delete(id);
	Object.assign(draft, item);
	data.openItem = draft;
	return true;
}

// A draft that never persisted is never rewritten by a later round: drop it and its id
// together, or a reused round id would append new text to the previous turn's partial answer.
function retireDrafts(data) {
	if (!data.drafts.length) return;
	for (const [id, owner] of data.owners) if (data.drafts.includes(owner)) data.owners.delete(id);
	data.drafts.length = 0;
}

function fold(data, event) {
	if (!event || !Number.isFinite(event.seq)) return [];
	data.cursor = Math.max(data.cursor, event.seq);
	switch (event.type) {
		case "item": {
			const item = event.item;
			if (item?.kind === "user") retireDrafts(data);
			if (!settle(data, item)) {
				data.items.push(item);
				data.openItem = item;
			}
			data.streamLine = "";
			return ["items", "cursor", "streamLine"];
		}
		case "delta": {
			const text = typeof event.text === "string" ? event.text : "";
			let owner = data.owners.get(event.id);
			if (!owner) {
				owner = { kind: reasoningDelta(event.id) ? "reasoning" : "assistant", text: "" };
				data.drafts.push(owner);
				data.items.push(owner);
				data.openItem = owner;
				data.owners.set(event.id, owner);
			}
			owner.text += text;
			data.streamLine = text;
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
	const data = { ...EMPTY, items: [], owners: new Map(), openItem: null, drafts: [] };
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
			data.drafts = [];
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
