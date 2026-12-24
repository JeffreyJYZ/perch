// Wave 93i terminal skin. The link belongs to terminal-core.js (id
// perch-terminal-css, href /ui/terminal.css); that sheet imports the new
// token-only terminal-wave93.css, so old declarations keep their coverage and
// the skin wins by order. This module only draws the dense session surface.
import { STYLE_HREF, STYLE_ID, linkStyles } from "./terminal-core.js";

export { STYLE_HREF, STYLE_ID };
export const stylesheet = { id: STYLE_ID, href: STYLE_HREF };

function el(doc, tag, cls, text) {
	const node = doc.createElement(tag);
	if (cls) node.className = cls;
	if (text != null) node.textContent = text;
	return node;
}

function sessionRow(doc, session) {
	const row = el(doc, "div", "tm-session");
	const name = el(doc, "span", "tm-session-name", String(session?.name ?? "shell"));
	const meta = el(doc, "span", "tm-session-meta", String(session?.meta ?? ""));
	row.append(name, meta);
	return row;
}

function outputLines(doc, output) {
	const pre = el(doc, "pre", "tm-output");
	const lines = String(output ?? "").split("\n");
	for (const line of lines) {
		const failed = /^(error|fail|fatal)\b|exit\s+[1-9]/i.test(line);
		pre.append(el(doc, "span", `tm-output-line${failed ? " tm-output-error" : ""}`, line));
	}
	return pre;
}

/**
 * Draw one terminal surface: session rows, the command line with a drawn caret,
 * output in the muted ramp and an exit state that turns danger on failure.
 */
export function renderTerminal(root, state = {}, doc = root?.ownerDocument) {
	if (!root) return null;
	doc ??= globalThis.document;
	linkStyles(doc);
	root.classList?.add("tm-root");

	const head = el(doc, "div", "tm-head");
	head.append(el(doc, "span", "tm-title", "TERMINAL"));
	const sessions = el(doc, "div", "tm-sessions");
	for (const session of Array.isArray(state.sessions) ? state.sessions : []) {
		sessions.append(sessionRow(doc, session));
	}
	if (!sessions.children.length) sessions.append(el(doc, "p", "tm-empty", "No terminal sessions open."));

	const command = el(doc, "div", "tm-command");
	command.append(el(doc, "span", "tm-prompt", "$"));
	command.append(el(doc, "span", "tm-command-text", String(state.command ?? "")));
	command.append(el(doc, "span", "tm-caret", "▍"));
	command.setAttribute?.("aria-label", "Terminal command");

	const exit = state.exit;
	const failed = typeof exit === "number" && exit !== 0;
	const exitEl = el(doc, "span", `tm-exit${failed ? " tm-exit--failed" : ""}`, `exit ${exit ?? "—"}`);
	exitEl.dataset.exit = String(exit ?? "");
	if (failed) exitEl.setAttribute?.("role", "status");

	head.append(exitEl);
	root.replaceChildren(head, sessions, command, outputLines(doc, state.output));
	return root;
}

export function mount(root, ctx) {
	const draw = () => {
		const state = ctx?.state?.get?.() ?? ctx?.state ?? {};
		return renderTerminal(root, state, root?.ownerDocument ?? globalThis.document);
	};
	const view = draw();
	ctx?.subscribe?.(draw);
	return view;
}
