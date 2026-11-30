// Wave 93e row builders. Every row is a plain DOM subtree with a stable
// `trs-*` class, so the token-only stylesheet owns all colour and density.
import { highlightBlock, highlightLine } from "./transcript-syntax.js";

function el(doc, tag, cls, text) {
	const node = doc.createElement(tag);
	if (cls) node.className = cls;
	if (text != null) node.textContent = text;
	return node;
}

function head(doc, label, time) {
	const row = el(doc, "div", "trs-row-head");
	row.append(el(doc, "span", "trs-label", label));
	if (time) row.append(el(doc, "time", "trs-time", time));
	return row;
}

function blockHead(doc, path, kind) {
	const row = el(doc, "div", "trs-block-head");
	row.append(el(doc, "span", "trs-code-path", path));
	if (kind) row.append(el(doc, "span", "trs-block-kind", kind));
	return row;
}

export function turnRow(item, doc) {
	const kind = item?.kind === "user" ? "user" : "assistant";
	const node = el(doc, "div", `trs-row trs-turn trs-turn-${kind}`);
	node.append(head(doc, kind === "user" ? "You" : "Perch", item?.time ?? ""));
	node.append(el(doc, "div", "trs-prose", item?.text ?? ""));
	return node;
}

export function toolRow(item, doc) {
	const status = String(item?.status ?? "ok");
	const node = el(doc, "section", "trs-row trs-tool");
	node.dataset.status = status;
	const toggle = el(doc, "button", "trs-tool-head");
	toggle.type = "button";
	toggle.setAttribute?.("aria-expanded", "false");
	const body = el(doc, "div", "trs-tool-body");
	body.hidden = true;
	body.replaceChildren(...(item?.preview ? highlightBlock(item.preview, doc) : [el(doc, "span", "", item?.output ?? "")]));
	toggle.append(
		el(doc, "span", "trs-tool-icon", "▣"),
		el(doc, "span", "trs-tool-cmd", item?.command ?? item?.target ?? "tool"),
		el(doc, "span", "trs-tool-status", status),
		el(doc, "span", "trs-tool-metric", item?.metric ?? ""),
	);
	toggle.addEventListener?.("click", () => {
		const open = toggle.getAttribute?.("aria-expanded") === "true";
		toggle.setAttribute?.("aria-expanded", String(!open));
		body.hidden = open;
	});
	node.append(toggle, body);
	return node;
}

export function codeBlock(item, doc) {
	const node = el(doc, "section", "trs-row trs-code");
	node.append(blockHead(doc, item?.path ?? "", item?.kind === "read" ? "Read" : "Code"));
	const pre = el(doc, "pre", "trs-code-body");
	const code = el(doc, "code", "trs-code-text");
	code.replaceChildren(...highlightBlock(item?.code ?? item?.text ?? "", doc));
	pre.append(code);
	node.append(pre);
	return node;
}

export function diffBlock(item, doc) {
	const node = el(doc, "section", "trs-row trs-diff");
	const counts = el(doc, "span", "trs-diff-counts");
	counts.append(
		el(doc, "span", "trs-add-count", `+${item?.added ?? 0}`),
		el(doc, "span", "trs-del-count", `−${item?.removed ?? 0}`),
	);
	const top = blockHead(doc, item?.path ?? "", "");
	top.append(counts);
	node.append(top);
	const pre = el(doc, "pre", "trs-diff-body");
	for (const raw of String(item?.diff ?? "").split("\n")) {
		const kind = raw.startsWith("@@") ? "trs-diff-hunk"
			: raw.startsWith("+") ? "trs-diff-add"
			: raw.startsWith("-") ? "trs-diff-del"
			: "trs-diff-ctx";
		const line = el(doc, "span", `trs-diff-line ${kind}`);
		const glyph = raw.startsWith("+") ? "+" : raw.startsWith("-") ? "−" : " ";
		line.append(el(doc, "span", "trs-diff-glyph", glyph));
		const body = raw.startsWith("@@") ? raw : raw.slice(1);
		line.append(...highlightLine(body, doc));
		pre.append(line);
	}
	node.append(pre);
	return node;
}

export function thinkingRow(item, doc) {
	const state = item?.streaming ? "pending" : "done";
	const node = el(doc, "div", "trs-row trs-thinking");
	node.dataset.state = state;
	node.append(el(doc, "span", "trs-thinking-bar"));
	node.append(el(doc, "span", "trs-label", "Thinking"));
	if (state === "pending") node.append(el(doc, "span", "trs-thinking-dots", "•••"));
	node.append(el(doc, "span", "trs-thinking-text", item?.text ?? ""));
	return node;
}

export function errorBlock(item, doc) {
	const node = el(doc, "section", "trs-row trs-error");
	const headRow = el(doc, "div", "trs-error-head");
	const icon = el(doc, "span", "trs-error-icon", "!");
	icon.setAttribute?.("aria-hidden", "true"); // decorative glyph, never a target
	headRow.append(
		icon,
		el(doc, "span", "trs-label", "Error"),
		el(doc, "span", "trs-sep", "·"),
		el(doc, "span", "trs-label", "Tool result"),
	);
	const exit = String(item?.exit ?? "1");
	const exitEl = el(doc, "span", "trs-exit", `exit ${exit}`);
	exitEl.dataset.exit = exit;
	headRow.append(exitEl);
	const body = el(doc, "pre", "trs-error-body");
	body.replaceChildren(...highlightLine(String(item?.message ?? ""), doc));
	node.append(headRow, body);
	return node;
}

export function emptyState(doc) {
	const node = el(doc, "div", "trs-empty");
	node.append(el(doc, "span", "trs-empty-mark", "◦"));
	node.append(el(doc, "p", "trs-empty-line", "No messages yet."));
	node.append(el(doc, "p", "trs-empty-hint", "Replies appear here once you send a message."));
	return node;
}

export function loadingState(doc) {
	const node = el(doc, "div", "trs-loading");
	node.setAttribute?.("role", "status");
	node.append(el(doc, "span", "trs-loading-pulse"));
	node.append(el(doc, "span", "trs-loading-text", "Loading transcript…"));
	return node;
}
