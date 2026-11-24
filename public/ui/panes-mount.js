// Wave 93n — wire the right inspector into the app shell. Data stays derived from
// view state; this module owns neither the pane's skin nor its row internals.
import { mount } from "./panes.js";

export function inspectorData(ctx) {
	const sessions = ctx.state?.get?.("sessions") ?? [];
	const activeId = ctx.state?.get?.("activeId") ?? null;
	const at = sessions.findIndex((s) => s.id === activeId);
	const active = at >= 0 ? sessions[at] : {};
	const usage = ctx.state?.get?.("usage") ?? {};
	const prompt = Number.isFinite(usage.prompt)
		? usage.prompt
		: (usage.input ?? 0) + (usage.cacheRead ?? 0);
	const percent = Number.isFinite(usage.percent)
		? usage.percent
		: usage.contextWindow > 0 ? (prompt / usage.contextWindow) * 100 : 0;
	return {
		meter: {
			percent,
			used: prompt,
			limit: usage.contextWindow ?? 0,
			cost: usage.cost,
		},
		branch: { name: active.branch || active.worktree?.split("/").pop() || "—" },
		files: [],
		todo: [],
		session: { current: at + 1, total: sessions.length },
	};
}

export function mountInspector(host, ctx) {
	if (!host) return null;
	const view = mount(host, inspectorData(ctx));
	ctx.subscribe?.(() => view.render(inspectorData(ctx)));
	return view;
}
