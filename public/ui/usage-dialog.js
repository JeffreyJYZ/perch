// View usage dialog. A native <dialog> owns the top layer, Esc dismissal and
// focus return; this module adds no key handler. Every row is one field of the
// last turn or of `session.stats`, read once per open, and a field the stats do
// not carry leaves its row out. No allowance, quota, budget or reset time is
// invented, and money stays on the meter's summary line: the dialog is a token
// view, so the `$` the summary shows never appears here.

import { mount as mountContext } from "./context-pane.js";
import { drawSession, drawTurn } from "./meter-rows.js";

const STYLE_ID = "usage-dialog-styles";
export const DIALOG_ID = "usage-dialog";

function reason(e) {
	if (e == null) return "request failed";
	return typeof e === "string" ? e : e.message || String(e);
}

function ensureStyles(doc) {
	if (!doc?.head || !doc.createElement) return;
	if (typeof doc.getElementById === "function" && doc.getElementById(STYLE_ID)) return;
	const link = doc.createElement("link");
	link.id = STYLE_ID;
	link.rel = "stylesheet";
	link.href = "/ui/usage-dialog.css";
	doc.head.appendChild(link);
}

function part(doc, tag, cls) {
	const node = doc.createElement(tag);
	node.className = cls;
	return node;
}

const count = (n) => (typeof n === "number" && Number.isFinite(n) && n >= 0 ? n : undefined);

/** tokensIn + tokensOut, and only when both are real: one missing half has no total. */
export function sessionTotal(stats) {
	const inTokens = count(stats?.tokensIn);
	const out = count(stats?.tokensOut);
	return inTokens === undefined || out === undefined ? undefined : inTokens + out;
}

function drawTotal(doc, body, stats) {
	const total = sessionTotal(stats);
	if (total === undefined) return;
	const line = part(doc, "div", "meter-row usage-dialog-total");
	const label = part(doc, "span", "meter-label");
	label.textContent = "session total";
	const value = part(doc, "span", "meter-value");
	value.textContent = String(total);
	line.append(label, value);
	body.appendChild(line);
}

/** Cost belongs to the summary line; the dialog reports tokens only. */
function tokensOnly(usage) {
	return usage && typeof usage === "object" ? { ...usage, cost: undefined } : usage;
}

export function mountUsage(ctx) {
	const doc = globalThis.document;
	ensureStyles(doc);
	const dialog = part(doc, "dialog", "usage-dialog");
	dialog.id = DIALOG_ID;
	dialog.setAttribute("aria-labelledby", `${DIALOG_ID}-title`);

	const head = part(doc, "div", "usage-dialog-head");
	const heading = part(doc, "h2", "eyebrow");
	heading.id = `${DIALOG_ID}-title`;
	heading.textContent = "Usage";
	// Focus goes to the heading, never to Close: a focused control below the fold
	// scrolls the dialog, so the title and first rows would start off-screen.
	heading.tabIndex = -1;
	const closeButton = part(doc, "button", "usage-dialog-close");
	closeButton.type = "button";
	closeButton.textContent = "Close";
	head.append(heading, closeButton);

	const body = part(doc, "div", "usage-dialog-body");
	const turnBody = part(doc, "div", "usage-dialog-turn");
	const sessionBody = part(doc, "div", "usage-dialog-session");
	const contextSlot = part(doc, "div", "usage-dialog-context");
	const error = part(doc, "p", "usage-dialog-error");
	error.setAttribute("aria-live", "polite");
	body.append(turnBody, sessionBody, contextSlot);
	dialog.append(head, body, error);

	// The system prompt and last request were the meter popover's; they live here
	// now so the dialog is the one surface a click opens.
	const context = mountContext(contextSlot, ctx);

	let token = 0;
	const isOpen = () => Boolean(dialog.open);
	function close() {
		if (!isOpen()) return;
		if (typeof dialog.close === "function") dialog.close();
		else {
			dialog.open = false;
			dialog.fire?.("close");
		}
	}
	function drawStats(stats) {
		drawSession(sessionBody, stats);
		drawTotal(doc, sessionBody, stats);
	}
	function load(id) {
		const mine = token;
		Promise.resolve(
			ctx.invoke("session.stats", { id }, {
				quiet: true,
				onFailure: (sentence) => {
					if (isOpen() && token === mine) error.textContent = reason(sentence);
				},
			}),
		).then((stats) => {
			if (isOpen() && token === mine && stats !== undefined) drawStats(stats);
		});
	}
	function open() {
		if (isOpen()) return;
		token += 1;
		error.textContent = "";
		drawTurn(turnBody, tokensOnly(ctx.state?.get("usage")));
		sessionBody.replaceChildren();
		if (typeof dialog.showModal === "function") dialog.showModal();
		else dialog.open = true;
		// Same order session-details measured: focus the heading without scrolling,
		// then pin the dialog to the top. showModal still returns focus on close.
		heading.focus({ preventScroll: true });
		dialog.scrollTop = 0;
		// The reads start only once the dialog is open, so a refusal that lands on
		// the first tick reaches a visible line rather than a closed dialog.
		const id = ctx.state?.get("activeId");
		if (id) load(id);
		context.load(id);
	}
	closeButton.addEventListener("click", close);
	dialog.addEventListener("close", () => {
		token += 1;
		error.textContent = "";
	});
	return { open, close, dialog, body, turnBody, sessionBody, contextSlot, error, isOpen };
}
