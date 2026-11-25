// Search lane. Finds literal text in the nodes the transcript actually drew.
// Markdown markers live only in item text, never in these text nodes, so
// searching for "**" cannot match a bold run. No regex: "(" means "(".
import { keysInclude } from "./state-keys.js";

const GAP = "\uE000"; // private-use separator between rendered text nodes
const SKIP = new Set(["SCRIPT", "STYLE", "TEXTAREA", "INPUT"]);

function lower(value) {
	let out = "";
	for (let i = 0; i < value.length; i++) out += value[i].toLowerCase()[0] ?? value[i];
	return out;
}

/** Visible text nodes in reading order. Closed <details>, hidden nodes and the
 * empty placeholder contribute nothing; the bar itself is never passed here. */
export function visibleSegments(root, out = []) {
	for (const node of root?.childNodes ?? []) {
		if (node.nodeType === 3) { if (node.nodeValue) out.push(node); continue; }
		if (node.nodeType !== 1 || SKIP.has(node.tagName)) continue;
		if (node.hidden || node.getAttribute?.("aria-hidden") === "true") continue;
		if (node.classList?.contains("tr-empty")) continue;
		if (node.tagName === "DETAILS" && !node.open) {
			for (const child of node.children ?? []) if (child.tagName === "SUMMARY") visibleSegments(child, out);
			continue;
		}
		visibleSegments(node, out);
	}
	return out;
}

/** Literal, case-insensitive matches over text nodes. A match may span nodes.
 * Returns [{ parts: [{ node, start, end }] }] in document order. */
export function query(nodes, needle) {
	const target = typeof needle === "string" ? lower(needle) : "";
	if (!target) return [];
	const flat = [], owner = [], offset = [];
	(nodes ?? []).forEach((node, index) => {
		if (index) { flat.push(GAP); owner.push(-1); offset.push(-1); }
		const value = node.nodeValue ?? "";
		for (let i = 0; i < value.length; i++) { flat.push(value[i]); owner.push(index); offset.push(i); }
	});
	const hay = lower(flat.join(""));
	const found = [];
	for (let i = 0; i + target.length <= hay.length; ) {
		let j = 0, end = i;
		// Gaps are skipped, so the window can be wider than the query.
		for (let k = i; k < hay.length && j < target.length; k++) {
			end = k + 1;
			const ch = hay[k];
			if (ch === GAP) { if (j === 0 || j === target.length - 1) j = -1; continue; }
			if (ch !== target[j]) j = -1;
			if (j < 0) break;
			j++;
		}
		if (j !== target.length) { i++; continue; }
		const parts = [];
		for (let k = i; k < end; k++) {
			if (owner[k] < 0) continue;
			const last = parts[parts.length - 1];
			if (last && last.node === owner[k] && last.end === offset[k]) last.end++;
			else parts.push({ node: owner[k], start: offset[k], end: offset[k] + 1 });
		}
		found.push({ parts });
		i = end; // non-overlapping hits, the usual find-in-page behaviour
	}
	return found;
}

export function mount(bar, ctx) {
	const view = ctx.transcript ?? document.getElementById("transcript");
	const input = document.createElement("input");
	input.type = "search";
	input.placeholder = "Find in conversation";
	input.setAttribute("aria-label", "Find in conversation");
	input.style.cssText = "flex:1;min-width:0;background:var(--canvas);border:1px solid var(--line-strong);padding:3px 8px";
	const count = document.createElement("span");
	count.className = "search-count";
	count.setAttribute("role", "status");
	count.style.cssText = "font:11px var(--mono);color:var(--muted);white-space:nowrap";
	const buttons = [];
	for (const [glyph, label, act] of [["↑", "Previous match", -1], ["↓", "Next match", 1], ["×", "Close search", 0]]) {
		const button = document.createElement("button");
		button.type = "button"; button.textContent = glyph; button.setAttribute("aria-label", label);
		button.addEventListener("click", () => (act === 0 ? close() : go(act)));
		buttons.push(button);
	}
	bar.className = "search-bar";
	bar.hidden = true;
	bar.style.cssText = "display:flex;align-items:center;gap:8px;padding:6px 22px;border-bottom:1px solid var(--line);background:var(--surface)";
	bar.append(input, count, ...buttons);

	let nodes = [], matches = [], active = -1, marks = [];

	function unmark() {
		for (const { mark } of marks) {
			const parent = mark.parentNode;
			if (!parent) continue;
			parent.replaceChild(document.createTextNode(mark.textContent ?? ""), mark);
			parent.normalize?.();
		}
		marks = [];
	}

	function status() {
		count.textContent = !nodes.length ? "No messages to search. Open a session first." : !input.value ? "" : !matches.length ? "No matches. Try a different term." : `${active + 1} of ${matches.length}`;
	}

	function reveal() {
		const current = new Set(matches[active]?.parts ?? []);
		let first = null;
		for (const entry of marks) {
			const on = current.has(entry.part);
			entry.mark.dataset.active = String(on);
			entry.mark.style.outline = on ? "1px solid var(--accent)" : "none";
			if (on && !first) first = entry.mark;
		}
		if (!first) return;
		// Move only the scroll position: transcript items are left as they are.
		const box = first.getBoundingClientRect?.(), frame = view?.getBoundingClientRect?.();
		if (box && frame && typeof view.scrollTop === "number") view.scrollTop += box.top - frame.top - (frame.height - box.height) / 2;
		else first.scrollIntoView?.({ block: "center" });
	}

	function scan() {
		unmark();
		nodes = visibleSegments(view);
		matches = query(nodes, input.value);
		const byNode = new Map();
		for (const match of matches) for (const part of match.parts) {
			if (!byNode.has(part.node)) byNode.set(part.node, []);
			byNode.get(part.node).push(part);
		}
		for (const [index, parts] of byNode) {
			const node = nodes[index], value = node?.nodeValue ?? "";
			if (!node?.parentNode) continue;
			const frag = document.createDocumentFragment();
			let at = 0;
			for (const part of parts.sort((a, b) => a.start - b.start)) {
				if (part.start > at) frag.appendChild(document.createTextNode(value.slice(at, part.start)));
				const mark = document.createElement("mark");
				mark.className = "tr-hit";
				mark.style.cssText = "background:rgba(217,155,85,.28);border-bottom:1px solid var(--accent)";
				mark.textContent = value.slice(part.start, part.end);
				frag.appendChild(mark);
				marks.push({ part, mark });
				at = part.end;
			}
			if (at < value.length) frag.appendChild(document.createTextNode(value.slice(at)));
			node.parentNode.replaceChild(frag, node);
		}
		active = matches.length ? 0 : -1;
		status();
		reveal();
	}

	function go(step) {
		if (!matches.length) return;
		active = (active + step + matches.length) % matches.length;
		status();
		reveal();
	}

	function open() {
		bar.hidden = false;
		input.focus?.();
		input.select?.();
		scan();
	}

	/** Seed the bar from the global overlay: open on the matched line, no second search. */
	function find(text) {
		bar.hidden = false;
		input.value = typeof text === "string" ? text : "";
		input.focus?.();
		scan();
	}

	function close() {
		bar.hidden = true; unmark(); nodes = []; matches = []; active = -1;
		input.value = ""; count.textContent = "";
	}

	input.addEventListener("input", scan);
	input.addEventListener("keydown", (event) => {
		if (event.key === "Enter") { event.preventDefault?.(); go(event.shiftKey ? -1 : 1); }
		else if (event.key === "Escape") { event.preventDefault?.(); close(); }
	});
	ctx.subscribe?.((keys) => { if (!bar.hidden && keysInclude(keys, "items")) scan(); });

	const api = { open, close, find, next: () => go(1), previous: () => go(-1), query: () => input.value };
	ctx.searchBar = api; // the global overlay lands on a match through this one seam
	return api;
}
