// Background activity chips above the composer. The jobs and schedule panels own the
// commands and the refresh tick; chips read the heads those commands draw, so counts
// stay derived from `jobs` and `schedule` with no second poll and no new backend.
// A chip is a second entry to the bottom dock: it calls the toggleDock the mod+j chord uses.
// A chip click never touches prompt.send.

import { toggleDock } from "./jobs.js";
import { isFullRedraw, keysInclude } from "./state-keys.js";

const LINK_ID = "activity-chips-styles";
const REFRESH_MS = 1500;
const ACTIVITY_KEYS = ["items", "turn", "jobs", "schedule"];

function doc(root) {
	return root?.ownerDocument ?? globalThis.document;
}

function ensureStyles(document) {
	if (!document?.head || !document.createElement) return;
	if (typeof document.getElementById === "function" && document.getElementById(LINK_ID)) return;
	const link = document.createElement("link");
	link.id = LINK_ID;
	link.rel = "stylesheet";
	link.href = "/ui/activity-chips.css";
	document.head.append(link);
}

function insertBefore(parent, node, ref) {
	if (typeof parent?.insertBefore === "function") {
		parent.insertBefore(node, ref);
		return;
	}
	const kids = parent?.children ?? [];
	const at = kids.indexOf(ref);
	kids.splice(at < 0 ? kids.length : at, 0, node);
	if (parent) parent.children = kids;
}

function el(document, tag, cls, text) {
	const node = document.createElement(tag);
	node.className = cls;
	if (text != null) node.textContent = text;
	return node;
}

function findClass(node, cls) {
	if (!node) return null;
	if (String(node.className ?? "").split(/\s+/).includes(cls)) return node;
	for (const kid of node.children ?? []) {
		const hit = findClass(kid, cls);
		if (hit) return hit;
	}
	return null;
}

/** The panel head reads `N running` or `N scheduled`; an undrawn head reads zero. */
function countOf(head) {
	const match = /^\s*(\d+)\s/.exec(String(head?.textContent ?? ""));
	return match ? Number(match[1]) : 0;
}

/** `1 job`, `2 jobs`, `2 scheduled` — one chip per non-empty bucket. */
export function labels(jobs, schedule) {
	const out = [];
	if (jobs > 0) out.push(`${jobs} job${jobs === 1 ? "" : "s"}`);
	if (schedule > 0) out.push(`${schedule} scheduled`);
	return out;
}

function chip(document, text, onClick) {
	const button = el(document, "button", "activity-chip", text);
	button.type = "button";
	button.setAttribute("aria-label", `Show background activity: ${text}`);
	button.addEventListener("click", onClick);
	return button;
}

export function mount(root, ctx, ref) {
	const document = doc(root);
	ensureStyles(document);
	const row = el(document, "div", "activity-chips");
	row.hidden = true;
	row.setAttribute("aria-label", "Background activity");
	insertBefore(root, row, ref);

	let counts = { jobs: 0, schedule: 0 };
	let stopped = false;
	let timer = null;

	// The chord's action, reached through the same dock helper. No command, no draft.
	function toggle() {
		toggleDock();
	}

	function draw() {
		const words = labels(counts.jobs, counts.schedule);
		row.hidden = words.length === 0;
		row.replaceChildren(...words.map((word) => chip(document, word, toggle)));
	}

	function refresh() {
		if (stopped) return;
		const get = document?.getElementById;
		if (typeof get !== "function") return;
		const jobs = findClass(get.call(document, "jobs-host"), "jobs-head");
		const schedule = findClass(get.call(document, "schedule-host"), "jobs-head");
		counts = { jobs: countOf(jobs), schedule: countOf(schedule) };
		draw();
	}

	const unsubscribe = ctx?.subscribe?.((keys) => {
		if (isFullRedraw(keys) || ACTIVITY_KEYS.some((key) => keysInclude(keys, key))) refresh();
	});
	if (typeof globalThis.setInterval === "function") {
		timer = globalThis.setInterval(() => refresh(), REFRESH_MS);
		if (typeof timer?.unref === "function") timer.unref();
	}

	function stop() {
		stopped = true;
		unsubscribe?.();
		if (timer !== null && typeof globalThis.clearInterval === "function") {
			globalThis.clearInterval(timer);
		}
	}

	refresh();
	return { row, refresh, stop };
}
