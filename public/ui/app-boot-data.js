/**
 * The post-bridge half of boot: wait for the bridge, read settings/models/sessions, seed the
 * session boot, then restore the window. Split out of app.js so both files stay under the line
 * cap; app.js keeps the bridge guard and the mount order.
 */
import { applyTheme } from "./app-bridge.js";
import { applyBoot } from "./deeplink.js";
import { ACTIVE_KEY } from "./status.js";

export async function loadBoot({ ctx, invoke, controls, bootSessions, refreshSessions, openSession }) {
	await window.crust.ready;
	const [settings, models, sessions] = await Promise.all([
		invoke("settings.get", {}, { boot: true }),
		invoke("model.list", {}, { boot: true }),
		invoke("session.list", {}, { boot: true }),
	]);
	if (settings) {
		ctx.state.set("settings", settings);
		applyTheme(settings.theme);
		controls.stateTick.seed(settings);
	}
	if (models) ctx.state.set("models", models);
	bootSessions.seed(sessions);

	// The restore owns the boot window; a switch made while it runs claims the sequence.
	await bootSessions.restore((restoreOpen) =>
		applyBoot({
			search: globalThis.window?.location?.search,
			sessions,
			activeKey: ACTIVE_KEY,
			invoke,
			refreshSessions,
			openSession: restoreOpen,
		}),
	);
}
