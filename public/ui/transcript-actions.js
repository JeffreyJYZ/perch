// Copy, quote and code-block buttons for transcript items, split from
// transcript.js to respect its 200-line cap. All DOM globals are read at call
// time so page tests can stub navigator/document without reloading the module.
import { openQuoteComment } from "./quote-comment.js";

const COPIED_MS = 1100;
const SHOWN_LINES = 3; // lines a collapsed tool card shows
const flashTimers = new WeakMap();

// One copy path for message, code and tool buttons. Async Clipboard first; the
// webview fallback must run synchronously inside the click, so it is a try/catch.
export function clipboardWrite(text) {
	const nav = globalThis.navigator;
	if (nav?.clipboard?.writeText) {
		try {
			Promise.resolve(nav.clipboard.writeText(text)).catch(() => legacyCopy(text));
			return;
		} catch { /* fall through to legacy */ }
	}
	legacyCopy(text);
}

function legacyCopy(text) {
	const doc = globalThis.document;
	if (!doc?.createElement || !doc.execCommand) return;
	const field = doc.createElement("textarea");
	field.value = text;
	field.setAttribute("readonly", "");
	field.style.cssText = "position:fixed;top:0;opacity:0";
	doc.body?.appendChild?.(field);
	field.select?.();
	try { doc.execCommand("copy"); } finally { field.remove?.(); }
}

// Quote targets the real composer textarea — the same id the palette/picker focus.
export function quoteIntoComposer(text) {
	const ta = globalThis.document?.getElementById?.("prompt");
	if (!ta) return false;
	const quoted = String(text ?? "").split("\n").map((ln) => "> " + ln).join("\n");
	const draft = ta.value ?? "";
	ta.value = draft ? draft + "\n\n" + quoted : quoted;
	if (typeof ta.fire === "function") ta.fire("input"); // test DOM
	else if (globalThis.Event && typeof ta.dispatchEvent === "function") {
		ta.dispatchEvent(new globalThis.Event("input", { bubbles: true }));
	}
	ta.focus?.();
	return true;
}

function flash(button, text) {
	clearTimeout(flashTimers.get(button));
	button.textContent = text;
	button.setAttribute("data-copied", "");
	flashTimers.set(button, setTimeout(() => {
		button.textContent = "Copy";
		button.removeAttribute("data-copied");
		flashTimers.delete(button);
	}, COPIED_MS));
}

function actionButton(label, aria, onClick) {
	const button = globalThis.document.createElement("button");
	button.type = "button";
	button.className = "tr-action";
	button.setAttribute("aria-label", aria);
	button.textContent = label;
	button.addEventListener("click", onClick);
	return button;
}

function byTag(node, tag, out = []) {
	for (const kid of node.children ?? []) {
		if (String(kid.tagName).toLowerCase() === tag) out.push(kid);
		byTag(kid, tag, out);
	}
	return out;
}

function msg(e) {
	if (e == null) return "request failed";
	return typeof e === "string" ? e : e.message || String(e);
}

// The same note the boot and command paths draw: a plain transcript item, no banner.
function note(ctx, text) {
	const items = ctx?.state?.get?.("items") ?? [];
	ctx?.state?.set?.("items", [...items, { kind: "note", text: String(text) }]);
}

// `seq` rides on the item from session.open. Without it there is no cut point.
async function forkAt(rec, ctx) {
	const seq = rec.item?.seq;
	if (!ctx?.invoke || !Number.isFinite(seq)) return;
	const id = ctx.state?.get?.("activeId") ?? null;
	let answer;
	try {
		answer = await ctx.invoke("session.fork", { id, seq });
	} catch (error) {
		note(ctx, msg(error)); // a stubbed transport's refusal, still verbatim
		return;
	}
	if (answer === undefined || answer === null) return; // invoke already drew the note
	if (answer.ok === false) {
		note(ctx, answer.reason);
		return;
	}
	if (!answer.id) return;
	const sessions = await ctx.invoke("session.list", {});
	if (Array.isArray(sessions)) ctx.state?.set?.("sessions", sessions);
	ctx.command?.("session.open", { id: answer.id });
}

function messageActions(rec, ctx) {
	if (rec.actionsEl) return;
	const kind = rec.kind === "user" ? "user" : "assistant";
	const source = () => rec.text ?? rec.item?.text ?? "";
	const copy = actionButton("Copy", "Copy " + kind + " message", () => {
		clipboardWrite(source());
		flash(copy, "Copied");
	});
	const quote = actionButton("Quote", "Quote " + kind + " message into prompt", () => {
		if (quoteIntoComposer(source())) { flash(quote, "Quoted"); openQuoteComment(quote); }
	});
	const fork = actionButton("Fork", "Fork from here", () => {
		void forkAt(rec, ctx);
	});
	const row = rowActions(rec);
	row.append(copy, quote, fork);
}

function codeCopies(rec) {
	if (!rec.body) return;
	for (const pre of byTag(rec.body, "pre")) {
		if (pre.dataset?.copyReady) continue;
		if (pre.dataset) pre.dataset.copyReady = "1";
		const code = pre.children?.[0];
		const raw = code ? code.textContent ?? "" : pre.textContent ?? "";
		const button = actionButton("Copy", "Copy code block", () => {
			clipboardWrite(raw);
			flash(button, "Copied");
		});
		button.classList.add("tr-code-copy");
		// Same holder as message/tool actions: one placement rule, one offset
		// parent (the row). A fenced block never owns a floating copy button.
		const holder = rowActions(rec);
		holder.appendChild(button);
	}
}

/** The single `.tr-actions` holder a row owns, created on first use. */
function rowActions(rec) {
	if (rec.actionsEl) return rec.actionsEl;
	const holder = globalThis.document.createElement("div");
	holder.className = "tr-actions";
	rec.node.appendChild(holder);
	rec.actionsEl = holder;
	return holder;
}

// The head owns the real expansion flag in aria-expanded (the built rec only
// holds a snapshot of it), so read the attribute rather than a stale field.
function toolExpanded(rec) {
	return Array.from(rec.node.children ?? []).some(
		(kid) => String(kid.className).includes("tr-tool-head") && kid.getAttribute?.("aria-expanded") === "true",
	);
}

function toolCopy(rec) {
	if (rec.kind !== "tool" || rec.actionsEl) return;
	const button = actionButton("Copy", "Copy output from " + (rec.item.name || "tool"), () => {
		const full = rec.output?.textContent ?? "";
		const lines = full.split("\n");
		const truncated = lines.length > SHOWN_LINES && !toolExpanded(rec);
		clipboardWrite(truncated ? lines.slice(0, SHOWN_LINES).join("\n") : full);
		flash(button, truncated ? "Copied (truncated)" : "Copied");
	});
	button.classList.add("tr-tool-copy");
	rowActions(rec).appendChild(button);
}

// Idempotent: re-run after every render because a streaming delta replaces the
// body's children (and thus any code-copy buttons) with fresh markdown nodes.
export function decorate(rec, ctx) {
	if (rec.kind === "user" || rec.kind === "assistant") messageActions(rec, ctx);
	if (rec.kind === "tool") toolCopy(rec);
	codeCopies(rec);
}
