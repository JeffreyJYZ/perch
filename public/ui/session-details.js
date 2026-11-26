// Session details modal. Native <dialog> owns the top layer, focus containment,
// Esc dismissal and focus return to the Details button; no key handlers here.
// Metrics come from one stats call per open; a refusal shows in the dialog's
// own line. CSS is linked at runtime: index.html belongs to the app shell, not this lane.

import { NO_BRANCH } from "./header-facts.js";
import { copyText } from "./session-copy.js";

const LINK_ID = "session-details-styles";
const METRICS = [
	["Turns", "turns"],
	["Tools", "tools"],
	["Failed", "failed"],
	["Tokens in", "tokensIn"],
	["Tokens out", "tokensOut"],
];

function reason(e) {
	if (e == null) return "request failed";
	return typeof e === "string" ? e : e.message || String(e);
}

function stamp(t) {
	return typeof t === "number" && Number.isFinite(t) ? new Date(t).toISOString() : "—";
}

function ensureStyles(document) {
	if (!document?.head || !document.createElement) return;
	if (typeof document.getElementById === "function" && document.getElementById(LINK_ID)) return;
	const link = document.createElement("link");
	link.id = LINK_ID;
	link.rel = "stylesheet";
	link.href = "/ui/session-details.css";
	document.head.appendChild(link);
}

/** One-line summary kept for the header button and existing callers. */
export function formatStats(s) {
	if (!s) return "";
	const names = Object.entries(s.toolCalls ?? {})
		.map(([name, n]) => `${name}×${n}`)
		.join(", ");
	return `${s.turns} turns · ${names || "no calls"} · ${s.failedCalls} failed · ${s.tokensIn} in / ${s.tokensOut} out`;
}

/** First and last event time, straight from the log's millisecond stamps. */
export function formatTimes(s) {
	if (!s) return "";
	return `First ${stamp(s.firstAt)} · Last ${stamp(s.lastAt)}`;
}

/** A path breaks at separators, never mid-word: <wbr> adds a soft break, not text. */
function drawPath(document, value, raw, key, text) {
	value.replaceChildren?.();
	raw[key] = text;
	const parts = text.split("/");
	parts.forEach((part, index) => {
		if (part) value.append(document.createTextNode(part));
		if (index < parts.length - 1) {
			value.append(document.createTextNode("/"));
			value.append(document.createElement("wbr"));
		}
	});
}

export function mountDetails(button, ctx, parent) {
	const document = globalThis.document;
	ensureStyles(document);
	const dialog = document.createElement("dialog");
	dialog.className = "session-details-dialog";
	const heading = document.createElement("h2");
	heading.id = "session-details-title";
	heading.className = "eyebrow";
	heading.textContent = "Session details";
	heading.tabIndex = -1;
	dialog.setAttribute("aria-labelledby", heading.id);

	const values = {};
	const raw = {};
	function row(label, key, copyable, extra = "") {
		const line = document.createElement("div");
		line.className = `session-details-row ${extra}`.trim();
		const name = document.createElement("span");
		name.className = "session-details-label";
		name.textContent = label;
		const value = document.createElement("span");
		value.className = "session-details-value";
		value.dataset.detail = key;
		line.append(name, value);
		if (copyable) {
			const copy = document.createElement("button");
			copy.type = "button";
			copy.className = "session-details-copy";
			copy.dataset.copy = key;
			copy.setAttribute("aria-label", `Copy ${label}`);
			copy.textContent = "Copy";
			copy.addEventListener("click", () => void doCopy(key, copy));
			line.append(copy);
		}
		values[key] = value;
		return line;
	}

	const stats = document.createElement("div");
	stats.className = "session-details-stats";
	stats.dataset.detail = "stats";
	const metrics = {};
	for (const [label, key] of METRICS) {
		const cell = document.createElement("div");
		cell.className = "session-details-metric";
		const name = document.createElement("span");
		name.className = "session-details-metric-label";
		name.textContent = label;
		const value = document.createElement("span");
		value.className = "session-details-metric-value";
		value.dataset.detail = key;
		value.textContent = "—";
		cell.append(name, value);
		stats.append(cell);
		metrics[key] = value;
	}

	const error = document.createElement("p");
	error.className = "session-details-error";
	error.dataset.detail = "error";
	error.setAttribute("aria-live", "polite");
	const close = document.createElement("button");
	close.type = "button";
	close.className = "session-details-close";
	close.textContent = "Close";
	close.addEventListener("click", () => { if (dialog.open) dialog.close(); });

	dialog.append(
		heading,
		row("Title", "title"),
		row("ID", "id", true),
		row("Worktree", "worktree", true),
		row("Branch", "branch"),
		row("Model", "model"),
		stats,
		row("First", "first", false, "session-details-time"),
		row("Last", "last", false, "session-details-time"),
		error, close,
	);
	parent.appendChild(dialog);

	async function doCopy(key, btn) {
		const text = raw[key] ?? values[key]?.textContent ?? "";
		if (!text) return;
		const ok = await copyText(text);
		btn.textContent = ok ? "Copied" : "Copy failed";
		setTimeout(() => { btn.textContent = "Copy"; }, 2000);
	}

	function drawStats(s) {
		const tools = Object.entries(s.toolCalls ?? {})
			.map(([name, n]) => `${name}×${n}`)
			.join(", ") || "no calls";
		const next = {
			turns: s.turns, tools,
			failed: s.failedCalls,
			tokensIn: s.tokensIn,
			tokensOut: s.tokensOut,
		};
		for (const [key, val] of Object.entries(next)) metrics[key].textContent = String(val ?? "—");
		values.first.textContent = stamp(s.firstAt);
		values.last.textContent = stamp(s.lastAt);
	}

	async function open() {
		const id = ctx.state?.get("activeId");
		if (!id) return;
		const session = (ctx.state?.get("sessions") ?? []).find((s) => s.id === id) ?? {};
		values.title.textContent = session.title ?? "";
		values.id.textContent = id;
		values.branch.textContent = NO_BRANCH;
		values.model.textContent = session.model || "—";
		drawPath(document, values.worktree, raw, "worktree", session.worktree ?? "");
		for (const value of Object.values(metrics)) value.textContent = "—";
		values.first.textContent = "—";
		values.last.textContent = "—";
		error.textContent = "";
		dialog.showModal();
		heading.focus({ preventScroll: true });
		dialog.scrollTop = 0;
		const [statsResult, branch] = await Promise.allSettled([
			ctx.invoke("session.stats", { id }),
			ctx.invoke("worktree.branch", { id }),
		]);
		if (statsResult.status === "fulfilled") drawStats(statsResult.value);
		else error.textContent = reason(statsResult.reason);
		if (branch.status === "fulfilled") {
			values.branch.textContent = branch.value?.branch || NO_BRANCH;
		} else if (!error.textContent) {
			error.textContent = reason(branch.reason);
		}
	}

	button.addEventListener("click", () => void open());
	return { open, dialog, values, metrics, stats };
}
