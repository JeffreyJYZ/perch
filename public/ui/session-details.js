// Session details modal. The native <dialog> gives top layer, focus containment,
// Esc dismissal and focus return to the Details button. One stats and one branch
// call per open; a refusal is drawn verbatim in the dialog's own line. CSS is
// linked at runtime because index.html belongs to the app shell, not this lane.

import { copyText } from "./session-copy.js";

const LINK_ID = "session-details-styles";

function reason(e) {
	if (e == null) return "request failed";
	return typeof e === "string" ? e : e.message || String(e);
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

/** One stats line: `1 turns · write×1, grep×1 · 1 failed · 150 in / 20 out`. */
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
	const stamp = (t) => (typeof t === "number" && Number.isFinite(t) ? new Date(t).toISOString() : "—");
	return `First ${stamp(s.firstAt)} · Last ${stamp(s.lastAt)}`;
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
	dialog.setAttribute("aria-labelledby", heading.id);

	const values = {};
	function row(label, key, copyable) {
		const line = document.createElement("div");
		line.className = "session-details-row";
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

	const totals = document.createElement("p");
	totals.className = "session-details-line";
	totals.dataset.detail = "totals";
	const times = document.createElement("p");
	times.className = "session-details-line";
	times.dataset.detail = "times";
	const error = document.createElement("p");
	error.className = "session-details-error";
	error.dataset.detail = "error";
	error.setAttribute("aria-live", "polite");
	const close = document.createElement("button");
	close.type = "button";
	close.className = "session-details-close";
	close.textContent = "Close";
	close.autofocus = true;
	close.addEventListener("click", () => { if (dialog.open) dialog.close(); });

	dialog.append(
		heading,
		row("Title", "title"),
		row("ID", "id", true),
		row("Worktree", "worktree", true),
		row("Branch", "branch"),
		row("Model", "model"),
		totals, times, error, close,
	);
	parent.appendChild(dialog);

	async function doCopy(key, btn) {
		const text = values[key]?.textContent ?? "";
		if (!text) return;
		const ok = await copyText(text);
		btn.textContent = ok ? "Copied" : "Copy failed";
		setTimeout(() => { btn.textContent = "Copy"; }, 2000);
	}

	async function open() {
		const id = ctx.state?.get("activeId");
		if (!id) return;
		const session = (ctx.state?.get("sessions") ?? []).find((s) => s.id === id) ?? {};
		values.title.textContent = session.title ?? "";
		values.id.textContent = id;
		values.worktree.textContent = session.worktree ?? "";
		values.model.textContent = session.model || "—";
		values.branch.textContent = "—";
		totals.textContent = "";
		times.textContent = "";
		error.textContent = "";
		button.focus();
		dialog.showModal();
		const [stats, branch] = await Promise.allSettled([
			ctx.invoke("session.stats", { id }),
			ctx.invoke("worktree.branch", { id }),
		]);
		if (stats.status === "fulfilled") {
			totals.textContent = formatStats(stats.value);
			times.textContent = formatTimes(stats.value);
		} else {
			error.textContent = reason(stats.reason);
		}
		if (branch.status === "fulfilled") {
			values.branch.textContent = branch.value?.branch || "—";
		} else if (!error.textContent) {
			error.textContent = reason(branch.reason);
		}
	}

	button.addEventListener("click", () => void open());
	return { open, dialog, values };
}
