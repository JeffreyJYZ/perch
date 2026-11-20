// Cost lane: one meter beside the model line. Drawn from the turn's usage event; a model with no
// stated window draws nothing, and a model with no stated price draws tokens with no money.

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

export function mount(root, ctx) {
	const el = document.createElement("span");
	el.className = "cost-meter";
	el.style.marginLeft = "0.6em";
	el.setAttribute("aria-label", "Turn cost");

	function render() {
		const text = format(ctx.state?.get("usage"));
		if (!text) {
			el.remove();
			return;
		}
		el.textContent = text;
		if (el.parentNode !== root) root.appendChild(el);
	}

	ctx.subscribe((keys) => {
		if (keys.includes("usage") || keys.includes("activeId")) render();
	});
	render();
	return { render, format };
}
