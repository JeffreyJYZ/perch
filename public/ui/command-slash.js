// The slash-command half of the commander. Split from commands.js so the router stays
// under the file cap; every write still goes through the invoke passed by the router.

import { SLASH, unknown, answer, textOf } from "./command-support.js";

export async function runSlash({ ctx, invoke, payload, controls, refreshSessions }) {
	const raw = typeof payload.text === "string" ? payload.text.trim() : "";
	const m = /^\/(\S+)(?:\s+([\s\S]*))?$/.exec(raw);
	const name = m ? m[1] : raw;
	const arg = m ? (m[2] ?? "").trim() : "";
	const active = () => payload.id ?? ctx.state.get("activeId");
	if (!SLASH.includes(name)) {
		answer(ctx, { text: unknown(name) });
		return;
	}
	if (name === "import") {
		// Import creates its own session, so it needs no active id. The one
		// handler is the backend's session.import; its answer names the new id.
		const result = await invoke("session.import", { path: arg });
		if (result === undefined) return;
		await refreshSessions();
		answer(ctx, { text: `imported session "${result.id}"` });
		return;
	}
	const id = active();
	if (!id) {
		answer(ctx, { text: `/${name} needs a session — open one first.` });
		return;
	}
	// A side question draws one note and never enters the session log.
	if (name === "ask") {
		const result = await invoke("ask", { id, text: arg });
		if (result === undefined) return;
		answer(ctx, { text: `$ ${arg}\n${result.text ?? ""}` });
		return;
	}
	if (name === "compact" || name === "undo" || name === "diff") {
		const wire = name === "diff" && arg ? { id, path: arg } : { id };
		const result = await invoke(name, wire);
		// A thrown refusal is already drawn verbatim by invoke(); only the
		// typed { ok:false, reason } answers need drawing here. The reason
		// is the backend's own sentence — never wrapped or rephrased.
		if (result === undefined) return;
		if (result.ok === false) {
			answer(ctx, { text: textOf(result.reason) });
		} else if (name === "compact") {
			answer(ctx, { text: textOf(result.text) });
		} else if (name === "undo") {
			answer(ctx, { text: textOf(result.note), paths: result.restored ?? [] });
		} else {
			answer(ctx, { text: result.truncated ? "diff truncated" : "", blocks: result.files ?? [] });
		}
		return;
	}
	if (name === "rename") {
		const ok = await invoke("session.rename", { id, title: arg });
		if (ok === undefined) return;
		await refreshSessions();
		answer(ctx, { text: `renamed session to "${arg}"` });
		return;
	}
	const ok = await invoke("session.delete", { id });
	if (ok === undefined) return;
	controls?.poll?.clear(id);
	ctx.state.set("sessions", (ctx.state.get("sessions") ?? []).filter((s) => s.id !== id));
	if (ctx.state.get("activeId") === id) {
		controls?.poll?.stop();
		ctx.state.patch({ activeId: null, items: [], cursor: 0, turn: "idle" });
	}
	answer(ctx, { text: `deleted session "${id}"` });
}
