// ctx.command router. Every cross-module action passes through here; no lane
// reaches into another lane's DOM or calls the bridge for a write directly.
import { createHelpActions } from "./command-support.js";
import { runSlash } from "./command-slash.js";
import { createMenuNav } from "./menu-nav.js";
import { mountShortcuts } from "./shortcuts-dialog.js";
import { mountDigest } from "./digest-dialog.js";
import { scrollTranscriptBottom } from "./transcript-bottom.js";
import { writeNote } from "./notes.js";
/** Mount an overlay on first use; no app.js change, no work until the command runs. */
function overlay(ctx, key, mount) {
	if (ctx[key]) return ctx[key];
	const host = globalThis.document?.body;
	if (!host) return undefined;
	const view = mount(ctx);
	host.appendChild(view.dialog);
	ctx[key] = view;
	return view;
}
export function createCommander({
	ctx, invoke, note, controls, applyTheme, refreshSessions, openSession,
	crust = globalThis.window?.crust, warn = (line) => console.warn(line),
}) {
	const help = createHelpActions({ invoke, crust, warn });
	// File/Go rows park actions the switch has no case for; one delegation, one implementation.
	const menuNav = createMenuNav({ ctx, controls, openSession });
	// One state write for every settings answer: the composer and the chord read this only.
	const applySettings = (saved) => {
		if (!saved) return;
		ctx.state.set("settings", saved);
		applyTheme(saved.theme);
	};
	const commander = async function command(name, payload = {}) {
		const active = () => payload.id ?? ctx.state.get("activeId");
		switch (name) {
			case "session.new": {
				// A parked seam action carries its worktree and human title. The picker is
				// only the person's own New session path, never a replacement for that payload.
				const seededWorktree = typeof payload.worktree === "string" ? payload.worktree.trim() : "";
				const worktree = seededWorktree || (await invoke("worktree.pick"))?.path;
				if (!worktree) {
					note("No project chosen. No session was created.");
					return;
				}
				const args = { worktree };
				if (typeof payload.title === "string" && payload.title.trim()) {
					args.title = payload.title.trim();
				}
				const meta = await invoke("session.new", args);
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
				applySettings(await invoke("settings.save", payload));
				return;
			}
			case "mode.cycle": {
				// The palette row and the chord both land here; the saved view is the one
				// state change the composer control listens to. No turn is cancelled.
				applySettings(await invoke("mode.cycle", {}));
				return;
			}
			case "settings.open":
				controls.settings?.open?.();
				// The settings pane scrolls to a Help-menu section once, then clears the key.
				ctx.state.set("settingsSection", payload.section ?? "");
				return;
			case "settings.close": controls.settings?.close?.(); return;
			case "transcript.bottom":
				scrollTranscriptBottom(undefined, warn);
				return;
			case "search.open": controls.search?.open?.(); return;
			case "view.zoomIn": controls.pageZoom?.step(1); return;
			case "view.zoomOut": controls.pageZoom?.step(-1); return;
			case "view.zoomReset": controls.pageZoom?.reset(); return;
			case "palette.open": controls.palette?.open?.(); return;
			case "mcp.open": ctx.mcpDialog?.open?.(); return;
			case "sessionSearch.open": ctx.sessionSearch?.open?.(); return;
			case "snippets.open": ctx.snippets?.open?.(); return;
			case "shortcuts.open":
				overlay(ctx, "shortcutsDialog", mountShortcuts)?.open();
				return;
			case "digest.open":
				overlay(ctx, "digestDialog", mountDigest)?.open();
				return;
			case "notes.open":
				if (ctx.notes?.open) ctx.notes.open();
				else globalThis.document?.querySelector?.(".session-notes")?.click?.();
				return;
			case "notes.seed": {
				const key = (typeof payload.worktree === "string" && payload.worktree.trim()) || (ctx.state.get("activeId") ?? "");
				if (key) writeNote(key, payload.text ?? "");
				return;
			}
			case "quickOpen.open":
				// The palette mounts this dialog and publishes it on ctx at boot.
				ctx.fileQuickOpen?.open?.();
				return;
			case "file.open":
				controls.files?.tabs.select("files");
				return controls.files?.tree.open(payload.path);
			case "model.pick":
				controls.modelPicker?.open?.();
				return;
			case "pick.folder": {
				// Dev seam for the `pick` screen: open the same picker a person opens and
				// leave it open. Clicking Choose would pick PERCH_PICK_DIR and close the
				// dialog, leaving only the scrim in the frame. Guard lives in screens.ts.
				if (typeof controls.projectPicker?.open !== "function") {
					warn("pick: picker control not mounted; no dialog opened");
					return;
				}
				controls.projectPicker.open();
				return;
			}
			case "theme.toggle": {
				const current = ctx.state.get("settings")?.theme;
				await commander("settings.save", { theme: current === "light" ? "dark" : "light" });
				return;
			}
			case "command.run":
				await runSlash({ ctx, invoke, payload, controls, refreshSessions });
				return;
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