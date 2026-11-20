// ctx.command router. Every cross-module action passes through here; no lane
// reaches into another lane's DOM or calls the bridge for a write directly.

export function createCommander({ ctx, invoke, note, controls, applyTheme, refreshSessions, openSession }) {
	return async function command(name, payload = {}) {
		const active = () => payload.id ?? ctx.state.get("activeId");
		switch (name) {
			case "session.new": {
				const picked = await invoke("worktree.pick");
				if (!picked?.path) {
					note("No folder picked — no session created.");
					return;
				}
				const meta = await invoke("session.new", { worktree: picked.path });
				if (!meta) return;
				await refreshSessions();
				await openSession(meta.id);
				return;
			}
			case "session.open":
			case "session.select":
				await openSession(payload.id);
				return;
			case "session.rename": {
				const meta = await invoke("session.rename", { id: payload.id, title: payload.title });
				if (meta) await refreshSessions();
				return;
			}
			case "session.delete": {
				const ok = await invoke("session.delete", { id: payload.id });
				if (ok === undefined) return;
				controls.poll.clear(payload.id);
				ctx.state.set(
					"sessions",
					(ctx.state.get("sessions") ?? []).filter((session) => session.id !== payload.id),
				);
				if (ctx.state.get("activeId") === payload.id) {
					controls.poll.stop();
					ctx.state.patch({ activeId: null, items: [], cursor: 0, turn: "idle" });
					note("Session deleted. Open another or start a new one.");
				}
				return;
			}
			case "prompt.send": {
				const id = active();
				if (!id) {
					note("No session open. Create one before sending.");
					return;
				}
				const text = typeof payload.text === "string" ? payload.text : "";
				if (!text.trim() && !(payload.attachments || []).length) return;
				const ok = await invoke("prompt", { id, text, attachments: payload.attachments });
				if (ok !== undefined) {
					ctx.state.set("streamLine", "");
					controls.poll.wake();
				}
				return;
			}
			case "prompt.cancel": {
				const id = active();
				if (!id) return;
				const ok = await invoke("cancel", { id });
				if (ok !== undefined) {
					note("Turn cancelled.");
					controls.poll.wake();
				}
				return;
			}
			case "approval.answer": {
				const stored = ctx.state.get("approval");
				const request = stored?.id === payload.id ? stored : undefined;
				const ok = await invoke("permission.answer", {
					id: payload.id,
					request,
					decision: payload.decision,
				});
				if (ok !== undefined) controls.poll.wake();
				return;
			}
			case "settings.save": {
				const saved = await invoke("settings.save", payload);
				if (saved) {
					ctx.state.set("settings", saved);
					applyTheme(saved.theme);
				}
				return;
			}
			case "settings.open":
				controls.settings?.open?.();
				return;
			case "settings.close":
				controls.settings?.close?.();
				return;
			default:
				note(`Unknown command: ${name}`);
		}
	};
}
