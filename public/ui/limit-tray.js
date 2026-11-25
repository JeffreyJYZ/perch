// Text-only rate-limit readout. The host is created on mount but attached only
// after a real `limit` event; absent headers never draw a zero-valued tray.

import { keysInclude } from "./state-keys.js";

let stylesLinked = false;
function linkStyles() {
	if (stylesLinked || !document.head) return;
	stylesLinked = true;
	const link = Object.assign(document.createElement("link"), {
		rel: "stylesheet", href: "/ui/limit-tray.css",
	});
	document.head.appendChild(link);
}

function short(value) {
	if (!Number.isFinite(value)) return "0";
	if (value >= 1e6) return `${trim(value / 1e6)}M`;
	if (value >= 1e3) return `${trim(value / 1e3)}K`;
	return String(Math.round(value));
}
function trim(value) {
	return Number.isInteger(value) ? String(value) : value.toFixed(1).replace(/\.0$/, "");
}
const finite = (value) =>
	typeof value === "number" && Number.isFinite(value) ? value : undefined;

/** No usable pair returns null: the caller leaves the tray detached. */
export function format(event) {
	if (!event || event.type !== "limit" || event.source !== "headers") return null;
	const remainingRequests = finite(event.remainingRequests);
	const limitRequests = finite(event.limitRequests);
	const remainingTokens = finite(event.remainingTokens);
	const limitTokens = finite(event.limitTokens);
	const values = [];
	if (remainingRequests !== undefined && limitRequests !== undefined) {
		values.push(`requests ${short(remainingRequests)}/${short(limitRequests)}`);
	}
	if (remainingTokens !== undefined && limitTokens !== undefined) {
		values.push(`tokens ${short(remainingTokens)}/${short(limitTokens)}`);
	}
	if (values.length === 0) return null;
	// One line, and it is about requests: the dimension the brief asks to warn on.
	// A zero limit is a valid number but has no ratio; never divide by it.
	const low =
		limitRequests > 0 &&
		remainingRequests !== undefined &&
		remainingRequests <= limitRequests * 0.1;
	const warning = low ? `Low requests: ${short(remainingRequests)} left` : "";
	return { text: values.join(" · "), warning };
}

export function mount(root, ctx) {
	linkStyles();
	let host = null;
	let line = null;
	let warning = null;
	function attach() {
		if (host) return;
		host = document.createElement("span");
		host.className = "limit-tray";
		const label = document.createElement("span");
		label.className = "limit-tray-label";
		label.textContent = "Limits";
		line = document.createElement("span");
		line.className = "limit-tray-values";
		warning = document.createElement("span");
		warning.className = "limit-tray-warning";
		host.append(label, line, warning);
		root.appendChild(host);
	}
	function clear() {
		if (!host) return;
		host.remove();
		host = null;
		line = null;
		warning = null;
	}
	function update(event) {
		const shown = format(event);
		if (!shown) {
			clear();
			return;
		}
		attach();
		line.textContent = shown.text;
		warning.textContent = shown.warning;
		warning.hidden = !shown.warning;
	}
	ctx?.subscribe?.((keys) => {
		if (keysInclude(keys, "activeId") || keysInclude(keys, "session")) clear();
	});
	return { update, clear, format };
}
