// The summary line never changes. It becomes a disclosure button; one click opens a popover with
// the last turn and the session. Session totals are fetched once per open, never on every render.

let stylesLinked = false;
function linkStyles() {
	if (stylesLinked || !document.head) return;
	stylesLinked = true;
	const link = Object.assign(document.createElement("link"), {
		rel: "stylesheet", href: "/ui/meter.css",
	});
	document.head.appendChild(link);
}
function compact(tokens) {
	if (!Number.isFinite(tokens)) return "0";
	if (tokens >= 1e6) return `${(tokens / 1e6).toFixed(1)}M`;
	if (tokens >= 1e3) return `${(tokens / 1e3).toFixed(1)}K`;
	return String(Math.round(tokens));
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
const count = (n) => (typeof n === "number" && Number.isFinite(n) && n >= 0 ? n : undefined);
const time = (n) => typeof n === "number" && Number.isFinite(n) ? new Date(n).toISOString()
	: typeof n === "string" && n ? n : undefined;
function span(cls, text) {
	const node = document.createElement("span");
	return Object.assign(node, { className: cls, textContent: text });
}
function row(host, label, value) {
	if (value === undefined || value === null || value === "") return;
	const line = document.createElement("div");
	line.className = "meter-row";
	line.append(span("meter-label", label), span("meter-value", String(value)));
	host.appendChild(line);
}
function group(host, name) {
	const head = document.createElement("div");
	Object.assign(head, { className: "meter-group", textContent: name });
	host.appendChild(head);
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
function drawTurn(host, usage) {
	host.replaceChildren();
	group(host, "last turn");
	if (!usage) return;
	const prompt = count(usage.prompt) ?? (count(usage.input) ?? 0) + (count(usage.cacheRead) ?? 0);
	row(host, "prompt", count(prompt));
	row(host, "cache read", count(usage.cacheRead));
	row(host, "output", count(usage.output));
	if (typeof usage.cost === "number" && Number.isFinite(usage.cost)) {
		row(host, "cost", `$${usage.cost.toFixed(4)}`);
	}
	const window = count(usage.contextWindow);
	const percent = count(usage.percent) ?? (window ? (prompt / window) * 100 : undefined);
	if (percent !== undefined) row(host, "context", `${Math.round(percent)}%`);
}
function drawSession(host, stats) {
	host.replaceChildren();
	group(host, "session");
	if (!stats) return;
	row(host, "turns", count(stats.turns));
	const tools = stats.toolCalls && typeof stats.toolCalls === "object" ? stats.toolCalls : {};
	for (const name of Object.keys(tools).sort()) row(host, name, count(tools[name]));
	row(host, "failed calls", count(stats.failedCalls));
	row(host, "tokens in", count(stats.tokensIn));
	row(host, "tokens out", count(stats.tokensOut));
	row(host, "started", time(stats.firstAt));
	row(host, "last activity", time(stats.lastAt));
}
export function mount(root, ctx) {
	linkStyles();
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
		if (keys.includes("usage") || keys.includes("activeId")) render();
	});
	render();
	return { render, format, open: toggle, close };
}
