// Global session search overlay. The native <dialog> owns the top layer, Esc and
// focus return; the backend owns the cap and the "N more" count. No fake rows.
import { drawResults, ensureStyles, reason } from "./session-search-dom.js";

export function mount(ctx, controls = {}) {
	const doc = globalThis.document;
	ensureStyles(doc);
	const dialog = doc.createElement("dialog");
	dialog.className = "session-search-dialog";
	const title = doc.createElement("h2");
	title.id = "session-search-title";
	title.className = "eyebrow";
	title.textContent = "Search all sessions";
	dialog.setAttribute("aria-labelledby", title.id);
	const input = doc.createElement("input");
	input.type = "search";
	input.className = "session-search-input";
	input.placeholder = "Search all sessions";
	input.setAttribute("aria-label", "Search all sessions");
	input.autofocus = true;
	const status = doc.createElement("p");
	status.className = "session-search-status";
	status.setAttribute("role", "status");
	status.setAttribute("aria-live", "polite");
	const more = doc.createElement("p");
	more.className = "session-search-more";
	more.hidden = true;
	const results = doc.createElement("div");
	results.className = "session-search-results";
	const closeButton = doc.createElement("button");
	closeButton.type = "button";
	closeButton.className = "session-search-close";
	closeButton.textContent = "Close";
	dialog.append(title, input, status, more, results, closeButton);
	(doc.body ?? doc.documentElement).appendChild(dialog);

	let hits = [];
	let rowEls = [];
	let selected = -1;
	let moreCount = 0;
	let generation = 0;
	let returnTo = null;
	let timer = null;

	function paint() {
		rowEls.forEach((row, index) => {
			const on = index === selected;
			row.classList.toggle("session-search-active", on);
			row.setAttribute("aria-selected", String(on));
		});
	}

	function draw() {
		const drawn = drawResults(doc, results, hits, input.value.trim().length, (hit) => {
			selected = hits.indexOf(hit);
			paint();
			void enter();
		});
		rowEls = drawn.rowEls;
		selected = hits.length ? 0 : -1;
		paint();
		status.textContent = `${hits.length} match${hits.length === 1 ? "" : "es"} in ${drawn.sessions} session${drawn.sessions === 1 ? "" : "s"}`;
		more.textContent = moreCount > 0 ? `${moreCount} more` : "";
		more.hidden = moreCount <= 0;
	}

	function clear(message) {
		hits = [];
		rowEls = [];
		selected = -1;
		moreCount = 0;
		results.replaceChildren();
		more.textContent = "";
		more.hidden = true;
		status.textContent = message;
	}

	async function search() {
		const query = input.value.trim();
		generation += 1;
		const mine = generation;
		if (timer !== null) clearTimeout(timer);
		if (!query) {
			clear("Enter text to search every session.");
			return;
		}
		clear("Searching…");
		timer = setTimeout(async () => {
			timer = null;
			let answer;
			try {
				answer = await ctx.invoke("sessions.search", { query });
			} catch (error) {
				if (mine === generation) clear(reason(error));
				return;
			}
			if (mine !== generation) return;
			hits = Array.isArray(answer?.hits) ? answer.hits : [];
			moreCount = typeof answer?.more === "number" ? answer.more : 0;
			if (hits.length) draw();
			else clear(answer?.ok === true ? "No matches. Try a different search term." : reason(answer?.reason));
		}, ctx.searchDelay ?? 120);
	}

	function close() {
		generation += 1;
		if (timer !== null) clearTimeout(timer);
		timer = null;
		if (dialog.open && typeof dialog.close === "function") dialog.close();
		else {
			dialog.open = false;
			dialog.fire?.("close");
		}
		// Native showModal() returns focus to the invoker. Only the stub DOM needs help.
		if (typeof dialog.showModal !== "function") returnTo?.focus?.();
	}

	async function enter() {
		const hit = hits[selected];
		if (!hit) return;
		close();
		await ctx.command?.("session.open", { id: hit.id });
		await (ctx.searchBar ?? controls.search)?.find?.(hit.line);
	}

	function open() {
		returnTo = doc.activeElement ?? null;
		input.value = "";
		generation += 1;
		clear("Enter text to search every session.");
		if (typeof dialog.showModal === "function") dialog.showModal();
		else dialog.open = true;
		input.focus?.();
	}

	input.addEventListener("input", () => void search());
	closeButton.addEventListener("click", close);
	input.addEventListener("keydown", (event) => {
		if (event.key === "ArrowDown" || event.key === "ArrowUp") {
			event.preventDefault?.();
			if (!rowEls.length) return;
			const step = event.key === "ArrowDown" ? 1 : -1;
			selected = (selected + step + rowEls.length) % rowEls.length;
			paint();
		} else if (event.key === "Enter") {
			event.preventDefault?.();
			void enter();
		} else if (event.key === "Escape" && typeof dialog.showModal !== "function") {
			event.preventDefault?.();
			close();
		}
	});
	dialog.addEventListener("close", () => {
		generation += 1;
	});

	return { open, close, isOpen: () => Boolean(dialog.open), dialog, input, status, more, results,
		rows: () => rowEls.slice() };
}
