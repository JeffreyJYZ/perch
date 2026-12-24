// One number vocabulary for the header meter and the inspector. Lowercase k,
// two-decimal money, integer percent; both surfaces read from this one source.
export function compact(value) {
	if (!Number.isFinite(value)) return "—";
	if (Math.abs(value) >= 1e6) return `${(value / 1e6).toFixed(1)}M`;
	if (Math.abs(value) >= 1e3) return `${(value / 1e3).toFixed(1)}k`;
	return String(Math.round(value));
}

export function formatCost(cost) {
	if (!Number.isFinite(cost)) return "—";
	return `$${cost.toFixed(2)}`;
}

export function formatPercent(percent) {
	return Number.isFinite(percent) ? `${Math.round(percent)}%` : "—";
}

/** The one line both the meta row and the inspector assemble. */
export function usageLine(usage) {
	if (!usage || !Number.isFinite(usage.contextWindow) || usage.contextWindow <= 0) return "";
	const prompt = Number.isFinite(usage.prompt)
		? usage.prompt
		: (usage.input ?? 0) + (usage.cacheRead ?? 0);
	const percent = Number.isFinite(usage.percent)
		? usage.percent
		: (prompt / usage.contextWindow) * 100;
	let text = `${compact(prompt)} (${formatPercent(percent)})`;
	if (Number.isFinite(usage.cost)) text += ` · ${formatCost(usage.cost)}`;
	return text;
}
