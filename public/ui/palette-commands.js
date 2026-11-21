// Commands section for the palette. Search goes through the backend's
// commands.search — no second protocol list lives here. A result whose name
// matches an existing palette ACTION reuses that action's own command/payload;
// one with no action is a non-selectable reference row, never a fake command.

export const MIN_QUERY = 2;
const DEBOUNCE_MS = 120;

/** The command identifier an ACTION runs, whether it is a command or an effect. */
function idOf(action) {
	return action.command ?? action.effect;
}

/** Copy only the fields the palette's run() knows how to execute. */
function executable(action) {
	const out = {};
	for (const key of ["action", "effect", "insert", "command", "payload"]) {
		if (key in action) out[key] = action[key];
	}
	return out;
}

/** The matching palette ACTION for a protocol name, if there is one. */
export function actionFor(actions, name) {
	return (actions ?? []).find((action) => idOf(action) === name);
}

/**
 * Turn backend hits into palette rows. A hit with a palette action carries that
 * action's behaviour; a hit without one is a reference row (no click). A query
 * with no hits draws exactly one empty line.
 */
export function commandEntries(hits, actions) {
	if (!Array.isArray(hits) || hits.length === 0) {
		return [{ section: "Commands", label: "No commands found", reference: true, raw: true }];
	}
	return hits.map((hit) => {
		const base = { section: "Commands", label: hit.name, name: hit.name };
		const action = actionFor(actions, hit.name);
		if (action) return { ...base, ...executable(action) };
		return { ...base, reference: true, description: hit.description };
	});
}

/**
 * One request per settled query of two or more characters. `generation` drops
 * an answer for an older query, just as the Files section does.
 */
export function createCommandSearch(ctx, { actions, delay = DEBOUNCE_MS, isOpen = () => true } = {}) {
	let timer = null;
	let generation = 0;
	let hits = [];
	let searched = false;

	function cancel() {
		if (timer !== null) clearTimeout(timer);
		timer = null;
		generation += 1;
	}

	function reset() {
		cancel();
		hits = [];
		searched = false;
	}

	function query(text, onChange) {
		cancel();
		const q = typeof text === "string" ? text.trim() : "";
		if (q.length < MIN_QUERY) {
			hits = [];
			searched = false;
			onChange?.(hits);
			return;
		}
		const mine = generation;
		timer = setTimeout(async () => {
			timer = null;
			let answer;
			try {
				answer = await ctx.invoke("commands.search", { query: q });
			} catch {
				return;
			}
			if (mine !== generation) return; // a newer query or a close won
			hits = answer?.ok === true && Array.isArray(answer.commands) ? answer.commands : [];
			searched = true;
			if (isOpen()) onChange?.(hits);
		}, delay);
	}

	return {
		query,
		cancel,
		reset,
		entries: () => (searched ? commandEntries(hits, actions) : []),
		hits: () => hits.slice(),
	};
}
