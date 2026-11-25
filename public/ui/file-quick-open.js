// Quick-open dialog: a native <dialog> over the real files.search, preview via file-preview.
import { createPreview } from "./file-preview.js";
import { highlight } from "./palette-files.js";

const STYLE_ID = "file-quick-open-styles";
export const QUERY_LIMIT = 20; // the backend SEARCH_CAP
export const VISIBLE = 8; // rows drawn; the rest become the honest "N more"

function ensureStyles(doc) {
	if (!doc?.head || typeof doc.getElementById !== "function" || doc.getElementById(STYLE_ID)) return;
	const link = doc.createElement("link");
	link.id = STYLE_ID;
	link.rel = "stylesheet";
	link.href = "/ui/file-quick-open.css";
	doc.head.appendChild(link);
}

const reason = (value) =>
	value == null ? "Search failed." : typeof value === "string" ? value : value.message || String(value);

export function mount(host, ctx) {
	const doc = globalThis.document;
	ensureStyles(doc);
	const dialog = doc.createElement("dialog");
	dialog.className = "file-quick-open-dialog";
	const title = doc.createElement("h2");
	title.id = "file-quick-open-title";
	title.className = "eyebrow";
	title.textContent = "Go to file";
	dialog.setAttribute("aria-labelledby", title.id);
	const input = doc.createElement("input");
	input.type = "search";
	input.className = "file-quick-open-input";
	input.placeholder = "File name in this session";
	input.setAttribute("aria-label", "File name in this session");
	input.setAttribute("role", "combobox");
	input.setAttribute("aria-expanded", "false");
	input.autofocus = true;
	const status = doc.createElement("p");
	status.className = "file-quick-open-status";
	status.setAttribute("role", "status");
	status.setAttribute("aria-live", "polite");
	const results = doc.createElement("div");
	results.className = "file-quick-open-results";
	input.setAttribute("aria-controls", (results.id = "file-quick-open-results"));
	const more = doc.createElement("p");
	more.className = "file-quick-open-more";
	more.hidden = true;
	const closeButton = doc.createElement("button");
	closeButton.type = "button";
	closeButton.className = "file-quick-open-close";
	closeButton.textContent = "Close";
	dialog.append(title, input, status, results, more, closeButton);
	(host ?? doc.body ?? doc.documentElement).appendChild(dialog);

	let paths = [];
	let rowEls = [];
	let selected = -1;
	let generation = 0;
	let timer = null;
	let returnTo = null;
	let preview = null;
	let shownBefore = false;

	const activeId = () => ctx.state?.get?.("activeId");
	const worktree = () =>
		(ctx.state?.get?.("sessions") ?? []).find((s) => s?.id === activeId())?.worktree;

	function paint() {
		rowEls.forEach((row, i) => {
			const on = i === selected;
			row.classList.toggle("file-quick-open-active", on);
			row.setAttribute("aria-selected", String(on));
		});
	}

	function clear(message) {
		paths = [];
		rowEls = [];
		selected = -1;
		results.replaceChildren();
		more.textContent = "";
		more.hidden = true;
		input.setAttribute("aria-expanded", "false");
		status.textContent = message;
	}

	function draw(query) {
		const drawn = paths.slice(0, VISIBLE);
		results.replaceChildren();
		rowEls = drawn.map((path) => {
			const row = doc.createElement("button");
			row.type = "button";
			row.className = "file-quick-open-row";
			row.setAttribute("aria-label", path);
			highlight(row, path, query);
			row.addEventListener("click", () => {
				selected = paths.indexOf(path);
				paint();
				void enter();
			});
			results.append(row);
			return row;
		});
		selected = drawn.length ? 0 : -1;
		paint();
		const extra = paths.length - drawn.length;
		more.textContent = extra > 0 ? `${extra} more` : "";
		more.hidden = extra <= 0;
		input.setAttribute("aria-expanded", String(drawn.length > 0));
		status.textContent = `${paths.length} file${paths.length === 1 ? "" : "s"} in this session.`;
	}

	async function search() {
		const query = input.value.trim();
		generation += 1;
		const mine = generation;
		if (timer !== null) clearTimeout(timer);
		if (!activeId()) return void clear("Open a session first.");
		if (!query) return void clear("Enter a file name to search.");
		clear("Searching…");
		timer = setTimeout(async () => {
			timer = null;
			let answer;
			try {
				answer = await ctx.invoke("files.search", { id: activeId(), query, limit: QUERY_LIMIT });
			} catch (error) {
				if (mine === generation) clear(reason(error));
				return;
			}
			if (mine !== generation) return;
			paths = answer?.ok === true && Array.isArray(answer.paths) ? answer.paths : [];
			if (paths.length) draw(query);
			else clear(answer?.ok === true ? "No matches. Try a different file name." : reason(answer?.reason));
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
		if (typeof dialog.showModal !== "function") returnTo?.focus?.();
	}

	async function enter() {
		const path = paths[selected];
		if (!path) return;
		close();
		const work = worktree();
		if (!work) return void (status.textContent = "Preview refused: this session has no worktree.");
		if (!preview) preview = createPreview({
			crust: globalThis.window?.crust,
			worktreeOf: worktree,
			toAbsolute: (wt, p) => `${String(wt).replace(/[\\/]+$/, "")}/${p.replace(/^[\\/]+/, "")}`,
			rowOf: () => null,
		});
		if (shownBefore) await preview.hide(); // createPreview toggles; a new pick must show
		shownBefore = true;
		await preview.show(path);
	}

	function open() {
		returnTo = doc.activeElement ?? null;
		input.value = "";
		generation += 1;
		clear(activeId() ? "Enter a file name to search." : "Open a session first.");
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
	dialog.addEventListener?.("close", () => { generation += 1; });

	return {
		open, close, isOpen: () => Boolean(dialog.open), dialog, input, status, more, results,
		rows: () => rowEls.slice(),
	};
}
