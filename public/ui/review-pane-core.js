// Pure DOM for the right-hand review pane. No bridge calls and no diff parser:
// every diff block goes through transcript-diff.js's tint(), the same renderer
// the transcript's review row uses. The controller owns "invoke once per open".
import { tint } from "./transcript-diff.js";

export const EMPTY_LINE = "No changes in this session";
export const LOADING_LINE = "Loading diff…";

/** `+n −n` for a single file's unified diff. The +++/--- headers are not lines of change. */
export function counts(diff) {
	const lines = String(diff ?? "").split("\n");
	let add = 0;
	let del = 0;
	for (const line of lines) {
		if (line.startsWith("+++") || line.startsWith("---")) continue;
		if (line.startsWith("+")) add += 1;
		else if (line.startsWith("-")) del += 1;
	}
	return { add, del };
}

/** A native disclosure per file: <summary> first, keyboard and find-in-page for free. */
export function buildPane(doc) {
	const host = doc.createElement("aside");
	host.className = "review-pane";
	host.id = "review-pane";
	host.setAttribute("role", "region");
	host.setAttribute("aria-label", "Review changes");

	const head = doc.createElement("div");
	head.className = "rp-head";
	const title = doc.createElement("span");
	title.className = "rp-title";
	title.textContent = "Review";
	const close = doc.createElement("button");
	close.type = "button";
	close.className = "rp-close";
	close.textContent = "Close";
	close.setAttribute("aria-label", "Close review pane");
	head.append(title, close);

	const list = doc.createElement("div");
	list.className = "rp-list";
	host.append(head, list);
	return { host, list, close };
}

/** One line in the list: the exact empty / refusal / loading sentence, verbatim. */
export function drawLine(doc, list, cls, text) {
	const line = doc.createElement("p");
	line.className = cls;
	line.textContent = String(text ?? "");
	list.replaceChildren(line);
	return line;
}

/**
 * Draw one disclosure per file. The <pre class="tr-diff"> is filled with the
 * file's diff text and handed to tint(); no second parser touches the text, so
 * an expanded row reads exactly like the transcript row for the same file.
 */
export function drawFiles(doc, list, files) {
	const rows = [];
	for (const file of Array.isArray(files) ? files : []) {
		const path = String(file?.path ?? "");
		const diff = String(file?.diff ?? "");
		const row = doc.createElement("details");
		row.className = "rp-file";
		const summary = doc.createElement("summary");
		summary.className = "rp-file-head";
		const name = doc.createElement("span");
		name.className = "rp-file-path";
		name.textContent = path;
		const count = doc.createElement("span");
		count.className = "rp-file-count";
		const { add, del } = counts(diff);
		count.textContent = `+${add} −${del}`;
		summary.append(name, count);
		const body = doc.createElement("div");
		body.className = "rp-file-body";
		const pre = doc.createElement("pre");
		pre.className = "tr-diff";
		pre.textContent = diff;
		body.append(pre);
		row.append(summary, body);
		rows.push(row);
		// tint() swaps a fresh <pre> in through the parent, so the node is in the row first.
		const block = tint(pre);
		block.setAttribute?.("tabindex", "0");
		block.setAttribute?.("role", "region");
		block.setAttribute?.("aria-label", `${path} diff`);
	}
	list.replaceChildren(...rows);
	return rows;
}
