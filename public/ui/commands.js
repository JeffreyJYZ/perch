// ctx.command router. Every cross-module action passes through here; no lane
// reaches into another lane's DOM or calls the bridge for a write directly.
import { SLASH, unknown, answer, textOf, createHelpActions } from "./command-support.js";
import { createMenuNav } from "./menu-nav.js";

export function createCommander({
	ctx, invoke, note, controls, applyTheme, refreshSessions, openSession,
	crust = globalThis.window?.crust, warn = (line) => console.warn(line),
}) {
	const help = createHelpActions({ invoke, crust, warn });
	// File/Go rows park actions the switch has no case for; one delegation, one implementation.
	const menuNav = createMenuNav({ ctx, controls, openSession });
	const commander = async function command(name, payload = {}) {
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
				const ok = await invoke("prompt", {
					id,
					text,
					attachments: payload.attachments,
					delivery: payload.delivery,
				});
				if (ok !== undefined) {
					ctx.state.set("streamLine", "");
					controls.poll.wake();
				}
				return ok;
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
				// The settings pane scrolls to a Help-menu section once, then clears the key.
				ctx.state.set("settingsSection", payload.section ?? "");
				return;
			case "settings.close": controls.settings?.close?.(); return;
			case "search.open": controls.search?.open?.(); return;
			case "view.zoomIn": controls.pageZoom?.step(1); return;
			case "view.zoomOut": controls.pageZoom?.step(-1); return;
			case "view.zoomReset": controls.pageZoom?.reset(); return;
			case "palette.open": controls.palette?.open?.(); return;
			case "mcp.open": ctx.mcpDialog?.open?.(); return;
			case "file.open":
				controls.files?.tabs.select("files");
				return controls.files?.tree.open(payload.path);
			case "model.pick":
				controls.modelPicker?.open?.();
				return;
			case "theme.toggle": {
				const current = ctx.state.get("settings")?.theme;
				await commander("settings.save", { theme: current === "light" ? "dark" : "light" });
				return;
			}
			case "command.run": {
				const raw = typeof payload.text === "string" ? payload.text.trim() : "";
				const m = /^\/(\S+)(?:\s+([\s\S]*))?$/.exec(raw);
				const name = m ? m[1] : raw;
				const arg = m ? (m[2] ?? "").trim() : "";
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
				controls.poll.clear(id);
				ctx.state.set("sessions", (ctx.state.get("sessions") ?? []).filter((s) => s.id !== id));
				if (ctx.state.get("activeId") === id) {
					controls.poll.stop();
					ctx.state.patch({ activeId: null, items: [], cursor: 0, turn: "idle" });
				}
				answer(ctx, { text: `deleted session "${id}"` });
				return;
			}
			default:
				if (menuNav(name, payload)) return;
				if (help[name]) {
					await help[name]();
					return;
				}
				note(`Unknown command: ${name}`);
		}
	};
	return commander;
}
