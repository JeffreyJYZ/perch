// The summary line never changes. It becomes a disclosure button; one click opens a popover with
// the last turn, the session and the last request. Totals are fetched once per open, never per render.

import { mount as mountContext } from "./context-pane.js";
import { keysInclude } from "./state-keys.js";
import { mount as mountLimitTray } from "./limit-tray.js";
import { compact, drawSession, drawTurn, group } from "./meter-rows.js";

let stylesLinked = false;
function linkStyles() {
	if (stylesLinked || !document.head) return;
	stylesLinked = true;
	const link = Object.assign(document.createElement("link"), {
		rel: "stylesheet", href: "/ui/meter.css",
	});
	document.head.appendChild(link);
}
/** The exact line the meter draws: `12.3K (6%) · $0.0042`. */
export function format(usage) {
	if (!usage || !Number.isFinite(usage.contextWindow) || usage.contextWindow <= 0) return "";
	const prompt = Number.isFinite(usage.prompt)
		? usage.prompt
		: (usage.input ?? 0) + (usage.cacheRead ?? 0);
	const percent = Number.isFinite(usage.percent)
		? usage.percent
		: (prompt / usage.contextWindow) * 100;
	let text = `${compact(prompt)} (${Math.round(percent)}%)`;
	if (typeof usage.cost === "number" && Number.isFinite(usage.cost)) {
		text += ` · $${usage.cost.toFixed(4)}`;
	}
	return text;
}
function contains(node, target) {
	for (let at = target; at; at = at.parentNode ?? at.parent) if (at === node) return true;
	return false;
}
function firstFocusable(node) {
	for (const kid of node.children ?? []) {
		const tag = (kid.tagName || "").toLowerCase();
		if ("button input select textarea a".includes(tag) || kid.attributes?.tabindex) return kid;
		const nested = firstFocusable(kid);
		if (nested) return nested;
	}
	return null;
}
export function mount(root, ctx) {
	linkStyles();
	// The rate-limit tray is a sibling, not part of the cost meter: it appears only
	// after a `limit` event and never depends on a usage event being present.
	const tray = mountLimitTray(root, ctx);
	const state = ctx.state;
	if (state) {
		const applyEvents = state.applyEvents;
		if (typeof applyEvents === "function") {
			state.applyEvents = (events) => {
				for (const event of events ?? []) if (event?.type === "limit") tray.update(event);
				return applyEvents(events);
			};
		}
		const apply = state.apply;
		if (typeof apply === "function") {
			state.apply = (event) => {
				if (event?.type === "limit") tray.update(event);
				return apply(event);
			};
		}
	}
	const host = document.createElement("span");
	host.className = "meter-host";
	const el = document.createElement("button");
	el.type = "button";
	el.className = "cost-meter";
	el.setAttribute("aria-label", "Turn cost");
	el.setAttribute("aria-haspopup", "dialog");
	el.setAttribute("aria-expanded", "false");
	const popover = document.createElement("div");
	popover.id = "cost-meter-details";
	popover.className = "cost-popover";
	popover.setAttribute("role", "dialog");
	popover.setAttribute("aria-label", "Turn and session details");
	popover.hidden = true;
	el.setAttribute("aria-controls", popover.id);
	const turnBody = document.createElement("div");
	const sessionBody = document.createElement("div");
	popover.append(turnBody, sessionBody);
	const context = mountContext(popover, ctx);
	host.append(el, popover);

	let attached = false;
	let isOpen = false;
	let token = 0;
	let outside = null;
	function attach() {
		if (attached) return;
		root.appendChild(host);
		attached = true;
	}
	function close() {
		if (!isOpen) return;
		isOpen = false;
		token += 1;
		popover.hidden = true;
		el.setAttribute("aria-expanded", "false");
		if (outside) document.removeEventListener?.("pointerdown", outside);
		outside = null;
	}
	function refuse(sentence) {
		sessionBody.replaceChildren();
		group(sessionBody, "session");
		const line = document.createElement("div");
		line.className = "meter-row meter-error";
		line.textContent = sentence;
		sessionBody.appendChild(line);
	}
	function loadStats() {
		sessionBody.replaceChildren();
		group(sessionBody, "session");
		const id = ctx.state?.get("activeId");
		if (!id) return;
		const mine = token;
		Promise.resolve(ctx.invoke("session.stats", { id }, {
			quiet: true,
			onFailure: (sentence) => { if (isOpen && token === mine) refuse(sentence); },
		})).then((stats) => {
			if (isOpen && token === mine && stats !== undefined) drawSession(sessionBody, stats);
		});
	}
	function toggle() {
		if (isOpen) {
			close();
			el.focus?.();
			return;
		}
		isOpen = true;
		popover.hidden = false;
		el.setAttribute("aria-expanded", "true");
		drawTurn(turnBody, ctx.state?.get("usage"));
		loadStats();
		context.load(ctx.state?.get("activeId"));
		firstFocusable(popover)?.focus?.();
		outside = (event) => {
			if (event.target !== el && !contains(popover, event.target)) close();
		};
		document.addEventListener?.("pointerdown", outside);
	}
	el.addEventListener("click", toggle);
	popover.addEventListener("keydown", (event) => {
		if (event.key !== "Escape") return;
		event.preventDefault?.();
		close();
		el.focus?.();
	});

	function render() {
		const usage = ctx.state?.get("usage");
		const text = format(usage);
		if (!text) {
			close();
			if (attached) host.remove();
			attached = false;
			el.textContent = "";
			return;
		}
		el.textContent = text;
		if (isOpen) drawTurn(turnBody, usage);
		attach();
	}
	ctx.subscribe((keys) => {
		if (keysInclude(keys, "usage") || keysInclude(keys, "activeId")) render();
	});
	render();
	return { render, format, open: toggle, close };
}
