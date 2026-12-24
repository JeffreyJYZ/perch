// Test-only page driver, armed by /?keyboard=1 in a CRUST_TEST dev run.
// Every input goes through crust's testing namespace: `key` for keys and `query`
// for what actually took focus. No cursor, no OS input, no hand-rolled page events.
import { orderSteps } from "./keyboard.steps.order.js";
import { overlaySteps } from "./keyboard.steps.overlays.js";
import { listSteps } from "./keyboard.steps.lists.js";

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const key = (value, modifiers = {}) => window.crust.invoke("testing", "key", { key: value, modifiers });
const query = (selector) => window.crust.invoke("testing", "query", { selector });
const type = (selector, text) => window.crust.invoke("testing", "type", { selector, text });
const click = (selector) => window.crust.invoke("testing", "click", { selector });

const results = [];
function check(name, ok, detail = "") {
	const line = `keyboard ${ok ? "PASS" : "FAIL"} ${name}${detail ? ` ${detail}` : ""}`;
	results.push({ name, ok, detail });
	console.warn(line);
	void window.crust.invoke("logging", "write", { level: ok ? "info" : "warn", message: line }).catch(() => {});
	return ok;
}

/** Read focus through `testing.query(":focus")`, with a DOM fallback: a hidden
 * WebView reports body-active as no `:focus` match even after a real `.focus()`. */
async function focusName() {
	const found = await query(":focus");
	const active = document.activeElement;
	if (!active || active === document.body) return found?.exists ? fromQuery(found) : "none";
	if (active.id) return `#${active.id}`;
	if (active.className) return `.${String(active.className).split(/\s+/)[0]}`;
	return active.getAttribute?.("aria-label") ? `[label:${active.getAttribute("aria-label")}]` : active.tagName;
}
function fromQuery(found) {
	const a = found.attributes || {};
	if (a.id) return `#${a.id}`;
	if (a.class) return `.${String(a.class).split(/\s+/)[0]}`;
	if (a["aria-label"]) return `[label:${a["aria-label"]}]`;
	return found.text ? `text:${found.text.slice(0, 24)}` : "?";
}

function visible(node) {
	if (node.hidden || node.disabled) return false;
	if (node.getAttribute?.("aria-hidden") === "true") return false;
	const style = globalThis.getComputedStyle?.(node);
	if (style && (style.display === "none" || style.visibility === "hidden" || style.visibility === "collapse"))
		return false;
	const box = node.getBoundingClientRect?.();
	return Boolean(box && box.width > 0 && box.height > 0);
}

/** Deepest open modal, or the document. Tab never escapes an open overlay. */
function activeRoot(doc) {
	const dialogs = [...doc.querySelectorAll("dialog[open]")];
	if (dialogs.length) return dialogs[dialogs.length - 1];
	const modal = [...doc.querySelectorAll('[role="dialog"][aria-modal="true"]')].filter(visible).pop();
	if (modal) return modal;
	const panels = [...doc.querySelectorAll("#settings:not([hidden]), .pick-host:not([hidden])")].filter(visible);
	return panels.pop() ?? doc;
}

function tabStops(root) {
	const nodes = [...root.querySelectorAll("a[href],button,input,select,textarea,[tabindex]")];
	return nodes
		.filter((node) => {
			if (!visible(node)) return false;
			const raw = node.getAttribute?.("tabindex");
			if (raw !== null && Number(raw) < 0) return false;
			return node.tabIndex >= 0;
		})
		.sort((a, b) => {
			const pa = Number(a.getAttribute?.("tabindex") ?? 0);
			const pb = Number(b.getAttribute?.("tabindex") ?? 0);
			if (pa !== pb) return pb - pa; // positive tabindices first
			return 0; // querySelectorAll is already document order
		});
}

// crust's `testing.key` dispatches a KeyboardEvent with no browser default, so Tab
// cannot move the caret and Escape cannot dismiss a native dialog. The driver
// supplies those two browser defaults; every key still travels through `testing.key`.
let pendingOpener = null;
document.addEventListener("keydown", (event) => {
	if (event.key === "Escape") {
		const dialog = activeRoot(document);
		if (dialog?.tagName === "DIALOG" && dialog.open) {
			setTimeout(() => {
				if (dialog.open) dialog.close();
				pendingOpener?.focus?.({ preventScroll: true });
			}, 0);
		}
		return;
	}
	if (event.key !== "Tab") return;
	const stops = tabStops(activeRoot(document));
	if (!stops.length) return;
	const at = stops.indexOf(document.activeElement);
	const next = event.shiftKey
		? stops[(at < 0 ? stops.length : at) - 1]
		: stops[(at + 1) % stops.length];
	if (next) next.focus?.({ preventScroll: true });
}, true);

async function until(predicate, timeoutMs = 10_000) {
	const end = Date.now() + timeoutMs;
	while (Date.now() < end) {
		if (predicate()) return true;
		await sleep(100);
	}
	return false;
}

async function main() {
	await window.crust.ready;
	// Offline fixture: the walkthrough tests traversal, not a provider login.
	const bridgeInvoke = window.crust.invoke.bind(window.crust);
	window.crust.invoke = (name, ...rest) =>
		name === "model.list"
			? Promise.resolve([{ id: "walk/a" }, { id: "walk/b" }, { id: "walk/c" }])
			: bridgeInvoke(name, ...rest);
	await until(() => document.querySelector("#composer-form") && document.querySelector("#prompt"));
	await until(() => document.querySelector("#session-title")?.textContent !== "No session", 8000);
	await sleep(1200); // let the parked settings.save land in page state
	const api = {
		key, query, type, click, sleep, check, focusName, activeRoot, tabStops,
		armOpener: (element) => { pendingOpener = element; },
	};
	await orderSteps(api);
	await overlaySteps(api);
	await listSteps(api);
	const failed = results.filter((result) => !result.ok);
	console.warn(`keyboard DONE ${results.length - failed.length}/${results.length} ${failed.length ? "FAIL" : "OK"}`);
	void window.crust
		.invoke("logging", "write", {
			level: failed.length ? "warn" : "info",
			message: `keyboard DONE ${results.length - failed.length}/${results.length}`,
		})
		.catch(() => {});
}

if (typeof window !== "undefined" && window.location?.search?.includes("keyboard=1")) {
	void main().catch((error) => console.warn(`keyboard ERROR ${String(error?.message ?? error)}`));
}
