// Palette helpers for the Files section. Search goes through the backend's
// files.search command — no second walker, and a chosen path rides the existing
// file.open route into the Files rail's viewer. No second viewer lives here.

export const MIN_QUERY = 2;
export const SEARCH_LIMIT = 20;
const DEBOUNCE_MS = 120;

/**
 * One request per settled query. `generation` makes an answer for an older query
 * a no-op: each new query (or a close/reset) invalidates the one before it.
 */
export function createFileSearch(ctx, { delay = DEBOUNCE_MS, isOpen = () => true } = {}) {
	let timer = null;
	let generation = 0;
	let paths = [];

	function cancel() {
		if (timer !== null) clearTimeout(timer);
		timer = null;
		generation += 1;
	}

	function reset() {
		cancel();
		paths = [];
	}

	function query(text, onChange) {
		cancel();
		const q = typeof text === "string" ? text.trim() : "";
		if (q.length < MIN_QUERY) {
			paths = [];
			onChange?.(paths);
			return;
		}
		const mine = generation;
		timer = setTimeout(async () => {
			timer = null;
			const id = ctx.state?.get?.("activeId");
			if (!id) return;
			let answer;
			try {
				answer = await ctx.invoke("files.search", { id, query: q, limit: SEARCH_LIMIT });
			} catch {
				return;
			}
			if (mine !== generation) return; // stale: a newer query or a close won
			paths = answer?.ok === true && Array.isArray(answer.paths) ? answer.paths : [];
			if (isOpen()) onChange?.(paths);
		}, delay);
	}

	return { query, cancel, reset, paths: () => paths.slice() };
}

/** Put the matched substring in <mark>; plain text stays in spans, textContent avoids HTML injection. */
export function highlight(container, text, query) {
	container.replaceChildren();
	const needle = typeof query === "string" ? query.trim().toLowerCase() : "";
	if (!needle) {
		container.textContent = text;
		return [];
	}
	const hay = text.toLowerCase();
	const marks = [];
	let last = 0;
	let at = hay.indexOf(needle, last);
	while (at !== -1) {
		if (at > last) {
			const plain = document.createElement("span");
			plain.textContent = text.slice(last, at);
			container.append(plain);
		}
		const mark = document.createElement("mark");
		mark.textContent = text.slice(at, at + needle.length);
		container.append(mark);
		marks.push(mark);
		last = at + needle.length;
		at = hay.indexOf(needle, last);
	}
	if (last < text.length) {
		const plain = document.createElement("span");
		plain.textContent = text.slice(last);
		container.append(plain);
	}
	if (marks.length === 0) container.textContent = text;
	return marks;
}

/** File rows carry the same command/payload shape as every other palette row. */
export function fileEntries(paths) {
	return paths.map((path) => ({
		section: "Files",
		label: path,
		command: "file.open",
		payload: { path },
	}));
}

/** Row rendering for all sections; aria-label keeps the full text for screen readers. */
export function drawRows(list, entries, query, onChoose) {
	const rowEls = [];
	const nodes = [];
	let section = "";
	entries.forEach((entry, index) => {
		if (entry.section !== section) {
			section = entry.section;
			const head = document.createElement("div");
			head.className = "pick-section eyebrow";
			head.textContent = section;
			nodes.push(head);
		}
		const row = document.createElement("div");
		row.className = "pick-row";
		row.id = `palette-row-${index}`;
		row.setAttribute("role", "option");
		row.setAttribute("aria-selected", "false");
		row.setAttribute("aria-label", entry.label);
		const label = document.createElement("span");
		label.setAttribute("aria-hidden", "true");
		highlight(label, entry.label, query);
		row.append(label);
		if (entry.running) {
			const running = document.createElement("span");
			running.className = "pick-running";
			running.textContent = "RUNNING";
			row.append(running);
		}
		row.addEventListener("click", () => onChoose(index));
		rowEls.push(row);
		nodes.push(row);
	});
	list.replaceChildren(...nodes);
	return rowEls;
}
