// The token/session rows inside the meter popover. The meter owns the disclosure
// lifecycle; this module owns only how a usage or stats object becomes DOM rows.

export function compact(tokens) {
	if (!Number.isFinite(tokens)) return "0";
	if (tokens >= 1e6) return `${(tokens / 1e6).toFixed(1)}M`;
	if (tokens >= 1e3) return `${(tokens / 1e3).toFixed(1)}K`;
	return String(Math.round(tokens));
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
export function group(host, name) {
	const head = document.createElement("div");
	Object.assign(head, { className: "meter-group", textContent: name });
	host.appendChild(head);
}
export function drawTurn(host, usage) {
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
export function drawSession(host, stats) {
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
