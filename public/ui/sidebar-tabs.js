// Rail tab order and visibility. The order array holds the three rail ids; a
// hidden tab is simply absent. Sessions is anchored: it is never hidden or removed.
// Pure helpers live here too so the store can import the same rules from one home.

export const RAIL_TAB_IDS = ["sessions", "files", "sources"];
export const DEFAULT_RAIL_TABS = ["sessions", "files", "sources"];

/** Drop unknown ids and duplicates, and keep Sessions present at the front. */
export function normalizeRailTabs(value) {
	if (!Array.isArray(value)) return [...DEFAULT_RAIL_TABS];
	const seen = new Set();
	const order = [];
	for (const id of value) {
		if (RAIL_TAB_IDS.includes(id) && !seen.has(id)) {
			seen.add(id);
			order.push(id);
		}
	}
	if (!seen.has("sessions")) order.unshift("sessions");
	return order;
}

export function isDefaultRailTabs(order) {
	return Array.isArray(order) && order.length === DEFAULT_RAIL_TABS.length &&
		order.every((id, at) => id === DEFAULT_RAIL_TABS[at]);
}

/** Swap a row with its neighbour; a move past either end is a no-op. */
export function moveRailTab(order, id, delta) {
	const at = order.indexOf(id);
	const to = at + delta;
	if (at < 0 || to < 0 || to >= order.length) return [...order];
	const next = [...order];
	[next[at], next[to]] = [next[to], next[at]];
	return next;
}

/** Sessions cannot be hidden. A revealed tab returns to its default position. */
export function setRailTabVisible(order, id, visible) {
	if (id === "sessions" || !RAIL_TAB_IDS.includes(id)) return [...order];
	if (!visible) return order.filter((other) => other !== id);
	if (order.includes(id)) return [...order];
	const next = [...order];
	const rank = RAIL_TAB_IDS.indexOf(id);
	let at = next.findIndex((other) => RAIL_TAB_IDS.indexOf(other) > rank);
	if (at < 0) at = next.length;
	next.splice(at, 0, id);
	return next;
}

/** Paint the rail from an order: DOM sequence, hidden tabs, active pane. */
export function mountRailTabs(ctx, byId) {
	const get = typeof byId === "function"
		? byId
		: (id) => (typeof document !== "undefined" && typeof document.getElementById === "function"
			? document.getElementById(id)
			: null);
	const host = get("rail-tabs");
	const tabs = Object.fromEntries(RAIL_TAB_IDS.map((id) => [id, get(`rail-${id}`)]));
	const panes = {
		sessions: get("session-pane"),
		files: get("file-pane"),
		sources: get("sources-pane"),
	};
	const rail = get("sidebar");
	let order = normalizeRailTabs(ctx.state?.settings?.railTabs ?? ctx.state?.get?.("settings")?.railTabs);
	let active = RAIL_TAB_IDS.find((id) => tabs[id]?.classList?.contains("is-active")) ?? "sessions";

	function select(which) {
		active = which;
		for (const id of RAIL_TAB_IDS) {
			const shown = id === which;
			if (tabs[id]) {
				tabs[id].className = shown ? "rail-tab is-active is-underlined" : "rail-tab";
				tabs[id].setAttribute?.("aria-selected", String(shown));
			}
			if (panes[id]) panes[id].hidden = !shown;
		}
		if (rail) rail.dataset.rail = which;
	}

	/** A hidden tab's pane stays reachable through Sessions, never a dead pane. */
	function redirect(which) {
		if (order.includes(which) || which === active) return;
		select("sessions");
	}

	function apply() {
		if (host && typeof host.replaceChildren === "function") {
			for (const id of RAIL_TAB_IDS) tabs[id]?.remove?.();
			for (const id of order) if (tabs[id]) host.append(tabs[id]);
		}
		for (const id of RAIL_TAB_IDS) {
			if (tabs[id]) tabs[id].hidden = !order.includes(id);
		}
		if (!order.includes(active)) select(order[0] ?? "sessions");
	}

	// file-tree.js owns the click-to-select path; watch its pane toggles so a
	// programmatic open of a hidden tab lands on Sessions instead. No DOM import here.
	if (typeof MutationObserver === "function") {
		let guarding = false;
		for (const id of ["files", "sources"]) {
			if (!panes[id] || typeof panes[id].setAttribute !== "function") continue;
			new MutationObserver(() => {
				if (guarding || order.includes(id)) return;
				guarding = true;
				try {
					redirect(id);
				} finally {
					guarding = false;
				}
			}).observe(panes[id], { attributes: true, attributeFilter: ["hidden"] });
		}
	}

	ctx.subscribe?.((keys) => {
		if (Array.isArray(keys) && !keys.includes("settings")) return;
		order = normalizeRailTabs(ctx.state?.settings?.railTabs ?? ctx.state?.get?.("settings")?.railTabs);
		apply();
	});
	apply();

	return {
		order: () => [...order],
		active: () => active,
		select,
		redirect,
		setOrder(next) {
			order = normalizeRailTabs(next);
			apply();
			return [...order];
		},
	};
}
