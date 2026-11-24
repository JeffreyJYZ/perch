// Wave 93f — right pane: context meter, branch, pinned files, todo, session counter.
// Builds DOM with a p- vocabulary; panes.css skins it. Colour only through --p- tokens.

import { fileList, todoList } from "./panes-lists.js";

export const PANES_LINK = "perch-panes-css";
export const WARN_AT = 75;
export const DANGER_AT = 100;

function linkStyles(doc) {
	const head = doc?.head;
	if (!head) return;
	const found = Array.from(head.children || []).some(
		(node) => node.id === PANES_LINK || node.attributes?.id === PANES_LINK,
	);
	if (found) return;
	const link = doc.createElement("link");
	link.setAttribute("id", PANES_LINK);
	link.setAttribute("rel", "stylesheet");
	link.setAttribute("href", "/ui/panes.css");
	head.appendChild(link);
}

function el(doc, tag, cls, text) {
	const node = doc.createElement(tag);
	node.className = cls;
	if (text !== undefined) node.textContent = String(text);
	return node;
}

export function compact(n) {
	if (!Number.isFinite(n)) return "—";
	return Math.abs(n) >= 1000 ? `${(n / 1000).toFixed(1)}K` : String(n);
}

export function meterClass(percent) {
	if (!Number.isFinite(percent)) return "";
	if (percent > DANGER_AT) return "is-danger";
	if (percent >= WARN_AT) return "is-warning";
	return "";
}

function figure(doc, label) {
	const root = el(doc, "div", "p-fig");
	const value = el(doc, "span", "p-fig-value", "—");
	root.append(el(doc, "span", "p-fig-label", label), value);
	return { root, value };
}

export function buildMeter(doc, data = {}) {
	const root = el(doc, "section", "p-meter");
	const head = el(doc, "div", "p-meter-head");
	const pct = el(doc, "span", "p-meter-pct", "0%");
	head.append(el(doc, "span", "p-label", "CONTEXT"), pct);
	const track = el(doc, "div", "p-meter-track");
	const fill = el(doc, "div", "p-meter-fill");
	track.appendChild(fill);
	const figures = el(doc, "div", "p-meter-figures");
	const used = figure(doc, "USED");
	const limit = figure(doc, "LIMIT");
	const cost = figure(doc, "COST");
	figures.append(used.root, limit.root, cost.root);
	root.append(head, track, figures);

	function render(value = {}) {
		const percent = Number.isFinite(value.percent) ? value.percent : 0;
		const width = Math.max(0, Math.min(100, percent));
		fill.style.width = `${width}%`;
		const state = meterClass(percent);
		fill.className = state ? `p-meter-fill ${state}` : "p-meter-fill";
		pct.textContent = `${Math.round(percent)}%`;
		used.value.textContent = compact(value.used);
		limit.value.textContent = compact(value.limit);
		cost.value.textContent =
			typeof value.cost === "number" && Number.isFinite(value.cost) ? `$${value.cost.toFixed(4)}` : "—";
	}
	render(data);
	return { root, fill, pct, used, limit, cost, render };
}

export function buildBranch(doc, data = {}) {
	const root = el(doc, "section", "p-branch");
	const name = el(doc, "span", "p-branch-name", "—");
	const status = el(doc, "span", "p-branch-status", "");
	root.append(el(doc, "span", "p-label", "BRANCH"), name, status);
	function render(value = {}) {
		name.textContent = typeof value.name === "string" && value.name ? value.name : "—";
		status.textContent = value.dirty ? "modified" : "";
	}
	render(data);
	return { root, name, status, render };
}

export function sessionCount(value = {}) {
	const current = Number.isFinite(value.current) ? value.current : 0;
	const total = Number.isFinite(value.total) ? value.total : 0;
	return total ? `${current} / ${total} sessions` : "No sessions";
}

export function mount(host, data = {}) {
	const doc = globalThis.document;
	linkStyles(doc);
	const root = el(doc, "aside", "pane-right");
	root.setAttribute?.("aria-label", "Session context");
	const meter = buildMeter(doc, data.meter);
	const branch = buildBranch(doc, data.branch);
	const files = fileList(doc, data.files);
	const todo = todoList(doc, data.todo);
	const count = el(doc, "footer", "p-session-count", sessionCount(data.session));
	root.append(meter.root, branch.root, files.root, todo.root, count);
	host.appendChild(root);

	function render(next = {}) {
		meter.render(next.meter);
		branch.render(next.branch);
		files.render(next.files ?? []);
		todo.render(next.todo ?? []);
		count.textContent = sessionCount(next.session);
	}
	render(data);
	return { root, meter, branch, files, todo, count, render };
}
