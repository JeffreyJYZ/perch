// Item builders for the transcript, split from transcript.js to respect its
// 200-line cap. The command-note case is the only new behaviour here.
import { renderMarkdown } from "./markdown.js";
import { buildCommandNote } from "./command-note.js";
import { tintCommandDiffs } from "./transcript-diff.js";
import { highlightBlock } from "./transcript-syntax.js";
import { EXTRA_KINDS, fixtureRow } from "./transcript-items-extra.js";

const COLLAPSED = "4.8em"; // three whole lines at the 1.6 line-height of .tr-tool-detail pre, so a preview never clips mid-glyph
let detailSeq = 0;

function make(cls, tag = "div") {
	const el = document.createElement(tag);
	el.className = cls;
	return el;
}

function label(text) {
	const el = make("tr-label");
	el.textContent = text;
	return el;
}

// Streaming caret lives inside the last text block, never beside it.
function placeCaret(body, item) {
	if (!body) return;
	for (const node of [...(body.children ?? [])]) {
		if (node.className === "trs-caret") node.remove?.();
	}
	if (!item?.streaming) return;
	const caret = document.createElement("span");
	caret.className = "trs-caret";
	caret.setAttribute?.("aria-hidden", "true");
	const last = body.children?.[body.children.length - 1] ?? body;
	last.appendChild(caret);
}

function textBody(item, cls) {
	const body = document.createElement("div");
	body.className = "tr-body " + cls;
	body.style.whiteSpace = "pre-wrap";
	body.textContent = item.text ?? "";
	return body;
}

function fillTool(rec, item) {
	rec.statusEl.textContent = (item.status ?? "").toLowerCase();
	rec.targetEl.textContent = item.target ?? "";
	rec.node.dataset.status = item.status ?? "";
	// Keep output as plain text: copy/truncation reads `.textContent` directly.
	// The preview carries the code line, so that is where syntax spans belong.
	rec.output.textContent = item.output ?? "";
	if (item.preview && !rec.preview) {
		rec.preview = document.createElement("pre");
		rec.preview.className = "tr-tool-preview";
		rec.preview.style.cssText = "max-height:" + COLLAPSED + ";overflow:hidden";
		rec.detail.insertBefore(rec.preview, rec.output);
	}
	if (rec.preview) rec.preview.replaceChildren(...highlightBlock(item.preview ?? "", document));
	rec.status = item.status;
	rec.outputText = item.output;
	rec.target = item.target;
	rec.previewText = item.preview;
}

function toolCard(item) {
	const node = make("tr-item tr-tool", "section");
	const head = document.createElement("button");
	head.type = "button";
	head.className = "tr-tool-head";
	head.setAttribute("aria-expanded", "false");
	const name = document.createElement("span");
	name.className = "tr-tool-name";
	name.textContent = item.name || "tool";
	const meta = document.createElement("span");
	meta.className = "tr-tool-meta";
	const targetEl = document.createElement("span");
	targetEl.className = "tr-tool-target";
	const statusEl = document.createElement("span");
	statusEl.className = "tr-tool-status";
	meta.append(targetEl, statusEl);
	head.append(name, meta);
	const detail = document.createElement("div");
	detail.className = "tr-tool-detail";
	detail.id = "tr-tool-" + ++detailSeq;
	const output = document.createElement("pre");
	output.className = "tr-tool-output";
	output.style.cssText = "max-height:" + COLLAPSED + ";overflow:hidden";
	detail.appendChild(output);
	head.setAttribute("aria-controls", detail.id);
	node.append(head, detail);

	const rec = {
		node, head, detail, statusEl, targetEl, output, preview: null,
		expanded: false, status: null, outputText: null, target: null, previewText: null,
	};
	head.addEventListener("click", () => {
		rec.expanded = !rec.expanded;
		for (const pre of [rec.output, rec.preview].filter(Boolean)) pre.style.maxHeight = rec.expanded ? "none" : COLLAPSED;
		head.setAttribute("aria-expanded", String(rec.expanded));
	});
	fillTool(rec, item);
	return rec;
}

export function buildItem(item) {
	const rec = { item, node: null, body: null, kind: item.kind };
	const extra = fixtureRow(item, document);
	if (extra) {
		Object.assign(rec, extra, { body: extra.node });
		return rec;
	}
	switch (item.kind) {
		case "user":
			rec.node = make("tr-item tr-user");
			rec.node.appendChild(label("You"));
			rec.body = textBody(item, "tr-user-text");
			rec.node.appendChild(rec.body);
			break;
		case "assistant":
			rec.node = make("tr-item tr-assistant");
			rec.node.appendChild(label("Assistant"));
			rec.body = document.createElement("div");
			rec.body.className = "tr-body tr-markdown";
			renderMarkdown(rec.body, item.text ?? "");
			placeCaret(rec.body, item);
			rec.node.appendChild(rec.body);
			rec.text = item.text ?? "";
			break;
		case "reasoning": {
			rec.node = make("tr-item tr-reasoning", "details");
			const sum = document.createElement("summary");
			sum.className = "tr-label";
			sum.textContent = "Reasoning";
			rec.node.appendChild(sum);
			rec.body = document.createElement("div");
			rec.body.className = "tr-body tr-markdown";
			renderMarkdown(rec.body, item.text ?? "");
			placeCaret(rec.body, item);
			rec.node.appendChild(rec.body);
			rec.text = item.text ?? "";
			break;
		}
		case "note":
			rec.node = make("tr-item tr-note");
			rec.node.appendChild(label("Note"));
			rec.body = textBody(item, "tr-note-text");
			rec.node.appendChild(rec.body);
			break;
		case "command": {
			const built = buildCommandNote(item, { make, label });
			// /diff opens the same renderer as the review row: same tinted lines.
			tintCommandDiffs(built.node);
			rec.node = built.node;
			rec.body = built.textEl;
			rec.text = item.text ?? "";
			break;
		}
		case "tool":
			Object.assign(rec, toolCard(item));
			break;
		default:
			rec.node = make("tr-item tr-note");
			rec.body = textBody({ text: String(item.text ?? "") }, "tr-note-text");
			rec.node.appendChild(rec.body);
	}
	return rec;
}

export function updateItem(rec, item) {
	// Read/diff/thinking/error payloads live outside `text`; rebuild those rows in
	// place so a later delta on the same object cannot leave a stale empty body.
	if (EXTRA_KINDS.includes(item.kind)) {
		const fresh = buildItem(item);
		rec.node.replaceChildren(...fresh.node.children);
		if (fresh.node.dataset) Object.assign(rec.node.dataset, fresh.node.dataset);
		rec.body = rec.node;
		return;
	}
	if (item.kind === "tool") {
		if (item.status !== rec.status || item.output !== rec.outputText || item.target !== rec.target || item.preview !== rec.previewText) {
			fillTool(rec, item);
		}
		return;
	}
	if (item.kind === "command") {
		const text = item.text ?? "";
		if (text === rec.text) return;
		rec.text = text;
		if (rec.body) rec.body.textContent = text;
		return;
	}
	const text = item.text ?? "";
	if (text === rec.text) return;
	rec.text = text;
	if (item.kind === "user" || item.kind === "note") rec.body.textContent = text;
	else renderMarkdown(rec.body, text);
	placeCaret(rec.body, item);
}
