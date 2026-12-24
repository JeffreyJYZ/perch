// The run's own log, in the window. `logging` is a plugin namespace, so this is the
// three-argument invoke form, crust.invoke("logging", "tail", args), not the app form.
// The answer is `{ records: ParsedLine[] }`; extra record fields stay in each row's title.

const LEVELS = ["trace", "debug", "info", "warn", "error"];
const SEVERITY = { error: 0, warn: 1, info: 2, debug: 3, trace: 4 }; // crust's order: lower is worse
const SOURCES = ["all", "app", "bridge", "page"];
const NAMES = ["time", "level", "source", "event", "msg"];
const LIMIT = 200;
const REFRESH_MS = 2000;

let stylesLinked = false;
function linkStyles() {
	if (stylesLinked || !globalThis.document?.head) return;
	stylesLinked = true;
	const link = globalThis.document.createElement("link");
	link.rel = "stylesheet";
	link.href = "/ui/debug-bar.css";
	globalThis.document.head.appendChild(link);
}

function node(tag, className, text) {
	const el = globalThis.document.createElement(tag);
	if (className) el.className = className;
	if (text !== undefined) el.textContent = text;
	return el;
}

function select(cls, options, value, label) {
	const el = node("select", cls);
	for (const option of options) {
		const item = node("option", "", option); item.value = option; el.appendChild(item);
	}
	el.value = value;
	el.setAttribute("aria-label", label);
	return el;
}

const isRaw = (r) => Boolean(r) && typeof r.raw === "string" && r.ts === undefined;

/** The five visible cells of one record; a raw line keeps its bytes in the message cell. */
export function parts(record) {
	if (isRaw(record)) return { cells: ["", "", "", "", record.raw], raw: true, record };
	const ts = typeof record?.ts === "string" ? record.ts : "";
	const cells = [
		ts.length >= 23 ? ts.slice(11, 23) : ts,
		String(record?.level ?? ""), String(record?.source ?? ""),
		String(record?.event ?? ""), String(record?.msg ?? ""),
	];
	return { cells, raw: false, record };
}

/** Exactly the text one visible row contributes to a Copy. */
export function rowText(record) {
	const { cells, raw } = parts(record);
	return raw ? cells[4] : cells.join(" · ");
}

function passes(level, source, record) {
	if (isRaw(record)) return source === "all"; // a raw line has no fields to match
	const severity = SEVERITY[record?.level];
	if (severity === undefined || severity > SEVERITY[level]) return false;
	return source === "all" || record?.source === source;
}

const TONE = { warn: "debug-warn", error: "debug-error" };

export function mount(root, ctx) {
	linkStyles();
	const wrap = node("div", "debug-bar-wrap is-collapsed");
	const bar = node("div", "debug-bar");
	bar.hidden = true; wrap.hidden = true; // nothing paints until the log first opens
	bar.setAttribute("role", "region"); bar.setAttribute("aria-label", "Application log");
	const head = node("div", "debug-bar-head");
	const level = select("debug-level", LEVELS, "debug", "Minimum log level");
	const source = select("debug-source", SOURCES, "all", "Log source");
	const copy = node("button", "debug-copy", "Copy"); copy.type = "button";
	const save = node("button", "debug-save", "Save…"); save.type = "button";
	const closeButton = node("button", "debug-close", "×"); closeButton.type = "button";
	closeButton.setAttribute("aria-label", "Close log");
	const chevron = node("button", "debug-chevron", "▸"); chevron.type = "button";
	chevron.setAttribute("aria-expanded", "false");
	chevron.setAttribute("aria-label", "Expand debug log");
	const status = node("span", "debug-status");
	status.setAttribute("role", "status");
	head.append(node("span", "debug-bar-title", "Log"), chevron, level, source, copy, save, closeButton, status);
	const rows = node("div", "debug-rows");
	rows.setAttribute("role", "log");
	bar.append(rows);
	wrap.append(head, bar); if (root) root.appendChild(wrap);
	let open = false;
	let timer = null, stopped = false;
	let records = [], failure = "";

	function shown() {
		return stopped ? [] : records.filter((r) => passes(level.value, source.value, r));
	}
	function draw() {
		rows.replaceChildren();
		if (failure) return void rows.appendChild(node("div", "debug-refusal", failure));
		if (!records.length)
			return void rows.appendChild(node("div", "debug-empty", "No log lines yet. Run the app to record events."));
		const list = shown();
		if (!list.length)
			return void rows.appendChild(node("div", "debug-empty", "No matching log lines. Try a different filter."));
		for (const record of list) {
			const { cells, raw, record: full } = parts(record);
			const tone = raw ? "debug-raw" : (TONE[cells[1]] ?? "debug-other");
			const line = node("div", `debug-row ${tone}`);
			for (let i = 0; i < cells.length; i++) {
				if (i) line.appendChild(node("span", "debug-sep", "·"));
				line.appendChild(node("span", `debug-${NAMES[i]}`, cells[i]));
			}
			line.setAttribute("title", JSON.stringify(full));
			rows.appendChild(line);
		}
	}
	function stopTimer() {
		if (timer !== null) { globalThis.clearInterval?.(timer); timer = null; }
	}
	function refuse(error) {
		failure = error?.message ? String(error.message) : String(error);
		stopped = true;
		stopTimer();
		draw();
	}
	async function refresh() {
		const doc = globalThis.document;
		if (!open || stopped || (doc && (doc.hidden || doc.visibilityState === "hidden"))) return;
		let answer;
		try {
			const crust = globalThis.window?.crust;
			if (!crust?.invoke) throw new Error("Bridge unavailable: open this page from crust");
			answer = await crust.invoke("logging", "tail", { limit: LIMIT, level: level.value });
		} catch (error) {
			refuse(error);
			return;
		}
		records = Array.isArray(answer?.records) ? answer.records : [];
		draw();
	}
	function syncChevron() {
		chevron.setAttribute("aria-expanded", String(open));
		chevron.setAttribute("aria-label", open ? "Collapse debug log" : "Expand debug log");
		chevron.textContent = open ? "▾" : "▸";
		wrap.classList.toggle("is-collapsed", !open);
	}
	function show() {
		if (open) return;
		open = true;
		bar.hidden = false; wrap.hidden = false; // first open mounts the strip; it stays after collapse
		syncChevron();
		if (!stopped) {
			timer = globalThis.setInterval(() => void refresh(), REFRESH_MS);
			void refresh();
		}
	}
	function close() {
		if (!open) return;
		open = false;
		bar.hidden = true;
		syncChevron();
		stopTimer(); // the moment the bar closes, the refresh stops
	}
	async function saveVisible() {
		const list = shown();
		const text = list.map(rowText).join("\n");
		if (!text) return;
		try {
			const crust = globalThis.window?.crust;
			if (!crust?.invoke) throw new Error("Bridge unavailable: open this page from crust");
			const answer = await crust.invoke("dialog", "savePanel", { suggestedName: "perch-log.txt" });
			const path = answer?.paths?.[0];
			if (!path) return; // cancelled: no write, no status line
			await crust.invoke("fs", "writeTextFile", { path, contents: text });
			status.textContent = `Saved ${list.length} lines to ${path}.`;
		} catch (error) {
			status.textContent = error?.message ? String(error.message) : String(error);
		}
	}
	async function copyVisible() {
		const text = shown().map(rowText).join("\n");
		if (!text) return;
		try {
			await globalThis.navigator.clipboard.writeText(text);
			status.textContent = "Copied";
		} catch {
			status.textContent = "Copy failed";
		}
	}
	copy.addEventListener("click", () => void copyVisible());
	save.addEventListener("click", () => void saveVisible());
	closeButton.addEventListener("click", close);
	chevron.addEventListener("click", () => (open ? close() : show()));
	level.addEventListener("change", draw);
	source.addEventListener("change", draw);

	return { data: () => records, toggle: () => (open ? close() : show()), close, refresh, shown };
}
