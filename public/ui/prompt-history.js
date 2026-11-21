// Per-worktree recall of the last 20 sent prompts. ArrowUp/Down browse only a
// single-line draft at the first line; multiline caret movement is left alone.
// Only prompt.send records here, so snippet inserts and /ask never appear.

export const HISTORY_KEY = "perch.prompt-history.v1";
export const HISTORY_CAP = 20;

function store() {
	try {
		return globalThis.localStorage ?? null;
	} catch {
		return null;
	}
}

export function readHistory() {
	let raw;
	try {
		raw = store()?.getItem(HISTORY_KEY);
	} catch {
		return {};
	}
	if (!raw) return {};
	let value;
	try {
		value = JSON.parse(raw);
	} catch {
		return {};
	}
	if (!value || typeof value !== "object" || Array.isArray(value)) return {};
	const out = {};
	for (const [key, list] of Object.entries(value)) {
		if (!Array.isArray(list)) continue;
		out[key] = list.filter((x) => typeof x === "string" && x.length > 0).slice(-HISTORY_CAP);
	}
	return out;
}

/** One key per worktree; a session with no worktree falls back to its id. */
export function activeKey(ctx) {
	const id = ctx.state?.get?.("activeId") ?? ctx.state?.activeId ?? null;
	if (id == null) return "";
	const sessions = ctx.state?.get?.("sessions") ?? [];
	const found = sessions.find((s) => s?.id === id);
	return found?.worktree || String(id);
}

export function appendHistory(all, key, text) {
	if (!key || typeof text !== "string" || !text.trim()) return all;
	const prev = Array.isArray(all[key]) ? all[key] : [];
	const next = [...prev.filter((x) => x !== text), text].slice(-HISTORY_CAP);
	return { ...all, [key]: next };
}

/** Wires the composer keys. Returns `onKey` (true = handled) and `record`. */
export function mountHistory(ta, ctx, keyOf) {
	let key = keyOf();
	let all = readHistory();
	let active = null;
	let index = -1;
	let draft = "";

	function reset() {
		active = null;
		index = -1;
		draft = "";
	}

	function sync() {
		const next = keyOf();
		if (next === key) return;
		key = next;
		all = readHistory();
		reset();
	}

	function onKey(ev) {
		sync();
		if (ev.key === "Escape") {
			if (active === null) return false;
			ev.preventDefault?.();
			ta.value = draft;
			reset();
			return true;
		}
		if (ev.key !== "ArrowUp" && ev.key !== "ArrowDown") return false;
		const value = ta.value ?? "";
		// A newline anywhere means the caret is in a multiline draft; let the
		// textarea move its own caret instead of recalling a prompt.
		if (value.includes("\n")) return false;
		const caret = Number.isInteger(ta.selectionStart) ? ta.selectionStart : value.length;
		if (value.slice(0, caret).includes("\n")) return false;
		const list = all[key] ?? [];
		if (!list.length) return false;
		if (active === null) {
			if (ev.key !== "ArrowUp") return false;
			draft = value;
			active = list;
			index = list.length - 1;
		} else if (ev.key === "ArrowUp") {
			if (index <= 0) return false;
			index -= 1;
		} else if (index >= active.length - 1) {
			ta.value = draft;
			reset();
			return true;
		} else index += 1;
		ev.preventDefault?.();
		ta.value = active[index] ?? "";
		return true;
	}

	function record(text) {
		sync();
		all = appendHistory(all, key, text);
		try {
			store()?.setItem(HISTORY_KEY, JSON.stringify(all));
		} catch {
			// Full quota keeps recall in memory for this run.
		}
		reset();
	}

	return { onKey, record, state: () => ({ active, index, draft, key }) };
}
