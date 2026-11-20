// Transcript lane: draws ctx.state.items, nothing else. New items are appended;
// a streaming delta mutates one item's text, so only that item's body is redrawn.
import { renderMarkdown } from "./markdown.js";

const COLLAPSED = "3.6em"; // tool output shows ~3 lines until expanded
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

function textBody(item, cls) {
	const body = document.createElement("div");
	body.className = "tr-body " + cls;
	body.style.whiteSpace = "pre-wrap";
	body.textContent = item.text ?? "";
	return body;
}

function fillTool(rec, item) {
	rec.statusEl.textContent = item.status ?? "";
	rec.targetEl.textContent = item.target ? " · " + item.target : "";
	rec.node.dataset.status = item.status ?? "";
	rec.output.textContent = item.output ?? "";
	if (item.preview && !rec.preview) {
		rec.preview = document.createElement("pre");
		rec.preview.className = "tr-tool-preview";
		rec.detail.insertBefore(rec.preview, rec.output);
	}
	if (rec.preview) rec.preview.textContent = item.preview ?? "";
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
	const statusEl = document.createElement("span");
	statusEl.className = "tr-tool-status";
	const targetEl = document.createElement("span");
	targetEl.className = "tr-tool-target";
	head.append(name, statusEl, targetEl);

	const detail = document.createElement("div");
	detail.className = "tr-tool-detail";
	detail.id = "tr-tool-" + ++detailSeq;
	detail.style.cssText = "max-height:" + COLLAPSED + ";overflow:hidden";
	const output = document.createElement("pre");
	output.className = "tr-tool-output";
	detail.appendChild(output);
	head.setAttribute("aria-controls", detail.id);
	node.append(head, detail);

	const rec = {
		node, head, detail, statusEl, targetEl, output, preview: null,
		expanded: false, status: null, outputText: null, target: null, previewText: null,
	};
	head.addEventListener("click", () => {
		rec.expanded = !rec.expanded;
		detail.style.maxHeight = rec.expanded ? "none" : COLLAPSED;
		head.setAttribute("aria-expanded", String(rec.expanded));
	});
	fillTool(rec, item);
	return rec;
}

function buildItem(item) {
	const rec = { item, node: null, body: null, kind: item.kind };
	switch (item.kind) {
		case "user":
			rec.node = make("tr-item tr-user");
			rec.node.appendChild(label("YOU"));
			rec.body = textBody(item, "tr-user-text");
			rec.node.appendChild(rec.body);
			break;
		case "assistant":
			rec.node = make("tr-item tr-assistant");
			rec.node.appendChild(label("ASSISTANT"));
			rec.body = document.createElement("div");
			rec.body.className = "tr-body tr-markdown";
			renderMarkdown(rec.body, item.text ?? "");
			rec.node.appendChild(rec.body);
			rec.text = item.text ?? "";
			break;
		case "reasoning": {
			rec.node = make("tr-item tr-reasoning", "details");
			const sum = document.createElement("summary");
			sum.className = "tr-label";
			sum.textContent = "REASONING";
			rec.node.appendChild(sum);
			rec.body = document.createElement("div");
			rec.body.className = "tr-body tr-markdown";
			renderMarkdown(rec.body, item.text ?? "");
			rec.node.appendChild(rec.body);
			rec.text = item.text ?? "";
			break;
		}
		case "note":
			rec.node = make("tr-item tr-note");
			rec.node.appendChild(label("NOTE"));
			rec.body = textBody(item, "tr-note-text");
			rec.node.appendChild(rec.body);
			break;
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

function updateItem(rec, item) {
	if (item.kind === "tool") {
		if (item.status !== rec.status || item.output !== rec.outputText || item.target !== rec.target || item.preview !== rec.previewText) {
			fillTool(rec, item);
		}
		return;
	}
	const text = item.text ?? "";
	if (text === rec.text) return;
	rec.text = text;
	if (item.kind === "user" || item.kind === "note") rec.body.textContent = text;
	else renderMarkdown(rec.body, text);
}

function readState(ctx) {
	const s = ctx.state;
	if (!s) return {};
	// Tolerate a store wrapper exposing get(); otherwise it is a plain state object.
	if (typeof s.get === "function") {
		try {
			const all = s.get();
			if (all && typeof all === "object") return all;
		} catch { /* fall through to plain object */ }
	}
	return s;
}

export function mount(root, ctx) {
	root.classList.add("transcript");
	root.setAttribute("role", "log");
	root.setAttribute("aria-label", "Transcript");
	const empty = document.createElement("p");
	empty.className = "tr-empty";
	empty.textContent = "No messages yet. Send a prompt to start this session.";
	root.appendChild(empty);

	let recs = []; // records parallel to the rendered items, keyed by identity
	function render() {
		const state = readState(ctx);
		const items = Array.isArray(state.items) ? state.items : [];
		empty.hidden = items.length > 0;
		const next = [];
		for (let i = 0; i < items.length; i++) {
			const item = items[i];
			let rec = recs[i];
			if (!rec || rec.item !== item) {
				rec = buildItem(item);
				root.appendChild(rec.node);
			} else {
				updateItem(rec, item);
			}
			next.push(rec);
		}
		const keep = new Set(next.map((r) => r.node));
		for (const rec of recs) if (!keep.has(rec.node)) rec.node.remove();
		recs = next;

		// Only the open streaming item announces; settled items stay quiet.
		for (const rec of recs) {
			if (!rec.body) continue;
			const open = rec.item === state.openItem && (rec.kind === "assistant" || rec.kind === "reasoning");
			if (open) rec.body.setAttribute("aria-live", "polite");
			else rec.body.removeAttribute("aria-live");
		}
	}

	render();
	if (ctx.subscribe) ctx.subscribe(render);
	return { render };
}
