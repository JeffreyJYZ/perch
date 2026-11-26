// Wave 93s — the inspector reads the session it is showing, not a constant.
// Stored usage arrives with session.open; pins/todos/branch come from that session's
// meta in shared state. Live turn state is the fallback while a turn is running.
import { NO_BRANCH } from "./header-facts.js";
import { meterValues, mount } from "./panes.js";

function active(ctx) {
	const sessions = ctx.state?.get?.("sessions") ?? [];
	const id = ctx.state?.get?.("activeId");
	const at = sessions.findIndex((session) => session?.id === id);
	return { meta: at >= 0 ? sessions[at] : {}, current: at + 1, total: sessions.length };
}

function pins(meta) {
	return Array.isArray(meta?.pinned)
		? meta.pinned.map((pin) => ({
			name: typeof pin === "string" ? pin : pin?.path ?? "",
			meta: typeof pin === "string" ? "" : `${pin?.lines ?? 0} lines`,
		}))
		: [];
}

function todos(meta) {
	return Array.isArray(meta?.todos)
		? meta.todos.map((todo) => ({ text: todo?.text ?? "", done: Boolean(todo?.done) }))
		: [];
}

function branchName(ctx, meta) {
	const shared = ctx.state?.get?.("branch");
	const raw = typeof shared === "string" && shared.trim()
		? shared.trim()
		: meta.branch || meta.worktree?.split(/[\\/]/).pop() || "";
	// The header's no-git sentinel is its button label; never reuse it as pane data.
	const neutral = /^(?:branch|\(no branch\))$/i.test(raw);
	return raw && !neutral ? raw : NO_BRANCH;
}

export function inspectorData(ctx) {
	const { meta, current, total } = active(ctx);
	// meterValues is the single derivation shared with the fixtures and the pane.
	const meter = meterValues(ctx.state?.get?.("usage"));
	return {
		meter,
		branch: {
			name: branchName(ctx, meta),
			sha: meta.sha,
			ahead: meta.ahead,
			behind: meta.behind,
		},
		files: pins(meta),
		todo: todos(meta),
		session: { current, total },
	};
}

export function mountInspector(host, ctx) {
	if (!host) return null;
	const view = mount(host, inspectorData(ctx));
	ctx.subscribe?.(() => view.render(inspectorData(ctx)));
	return view;
}
