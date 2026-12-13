// Wave 93f, right pane: context meter, branch, pinned files, todo, session counter.
// Builds DOM with a p- vocabulary; panes.css skins it. Colour only through --p- tokens.

import { NO_BRANCH, branchLabel } from "./header-facts.js";
import { fileList, todoList } from "./panes-lists.js";
import { compact as shorten, formatCost as money, formatPercent as pct } from "./usage-format.js";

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

export const compact = (n) => shorten(n);
export const formatCost = (cost) => money(cost);
export const formatPercent = (percent) => pct(percent);

/** The one meter derivation: prompt first, then input + cache read. */
export function meterValues(usage) {
	if (!usage || typeof usage !== "object") return null;
	const input = Number.isFinite(usage.input) ? usage.input : 0;
	const cacheRead = Number.isFinite(usage.cacheRead) ? usage.cacheRead : 0;
	const used = Number.isFinite(usage.prompt) ? usage.prompt : input + cacheRead;
	const limit = Number.isFinite(usage.contextWindow) ? usage.contextWindow : 0;
	const percent = Number.isFinite(usage.percent)
		? usage.percent
		: limit > 0
			? (used / limit) * 100
			: 0;
	return { percent, used, limit, cost: Number.isFinite(usage.cost) ? usage.cost : undefined };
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
	head.append(el(doc, "span", "p-label", "Context"), pct);
	const track = el(doc, "div", "p-meter-track");
	const fill = el(doc, "div", "p-meter-fill");
	track.appendChild(fill);
	const figures = el(doc, "div", "p-meter-figures");
	const used = figure(doc, "Used");
	const limit = figure(doc, "Limit");
	const cost = figure(doc, "Cost");
	figures.append(used.root, limit.root, cost.root);
	root.append(head, track, figures);

	function render(value) {
		const has =
			value &&
			typeof value === "object" &&
			(Number.isFinite(value.percent) ||
				Number.isFinite(value.used) ||
				Number.isFinite(value.limit) ||
				Number.isFinite(value.cost));
		if (!has) {
			fill.style.width = "0%";
			fill.className = "p-meter-fill";
			pct.textContent = "—";
			used.value.textContent = "—";
			limit.value.textContent = "—";
			cost.value.textContent = "—";
			return;
		}
		const percent = Number.isFinite(value.percent) ? value.percent : 0;
		const width = Math.max(0, Math.min(100, percent));
		fill.style.width = `${width}%`;
		const state = meterClass(percent);
		fill.className = state ? `p-meter-fill ${state}` : "p-meter-fill";
		pct.textContent = formatPercent(percent);
		used.value.textContent = compact(value.used);
		limit.value.textContent = compact(value.limit);
		cost.value.textContent = formatCost(value.cost);
	}
	render(data);
	return { root, fill, pct, used, limit, cost, render };
}

export function buildBranch(doc, data = {}) {
	const root = el(doc, "section", "p-branch");
	const name = el(doc, "span", "p-branch-name", NO_BRANCH);
	const status = el(doc, "span", "p-branch-status", "");
	root.append(el(doc, "span", "p-label", "Branch"), name, status);
	function render(value = {}) {
		// Never let the block's own label stand in for missing data.
		name.textContent = branchLabel(value.name);
		const parts = [];
		if (typeof value.sha === "string" && value.sha) parts.push(value.sha);
		if (Number.isFinite(value.ahead) || Number.isFinite(value.behind)) {
			parts.push(
				`↑${Number.isFinite(value.ahead) ? value.ahead : 0} ↓${
					Number.isFinite(value.behind) ? value.behind : 0
				}`,
			);
		}
		if (value.dirty) parts.push("modified");
		status.textContent = parts.join("  ");
	}
	render(data);
	return { root, name, status, render };
}

export function sessionCount(value = {}) {
	const current = Number.isFinite(value.current) ? value.current : 0;
	const total = Number.isFinite(value.total) ? value.total : 0;
	if (!total) return "No sessions.";
	const noun = total === 1 ? "session" : "sessions";
	// One shape for every case: a count plus its noun. The fraction appears only
	// for a filtered subset, so an unfiltered single never reads "1 / 1 sessions".
	return current < total ? `${current} / ${total} ${noun}` : `${total} ${noun}`;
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
