// The only entry point. Mounts state → poll → sidebar → transcript → composer →
// approval → settings, then routes cross-module actions through ctx.command.
import { mount as mountState } from "./state.js";
import { mount as mountPoll } from "./poll.js";
import { mount as mountSidebar } from "./sidebar.js";
import { mount as mountTranscript } from "./transcript.js";
import { mount as mountSearch } from "./search.js";
import { mount as mountKeys } from "./keys.js";
import { mountPageZoom } from "./page-zoom.js";
import { mount as mountJobs } from "./jobs.js";
import { mount as mountSchedule } from "./schedule.js";
import { mount as mountSessionMenu } from "./session-menu.js";
import { mount as mountComposer } from "./composer.js";
import { mount as mountQueueStrip } from "./queue-strip.js";
import { mount as mountMeter } from "./meter.js";
import { mount as mountDebugBar } from "./debug-bar.js";
import { mount as mountApproval } from "./approval.js";
import { mountRefusal } from "./refusal-notice.js";
import { mount as mountSettings } from "./settings.js";
import { mountSettingsOverlay } from "./settings-overlay.js";
import { mount as mountPalette } from "./palette.js";
import { mount as mountModelPicker } from "./model-picker.js";
import { mount as mountProjectPicker, wrapPickerRouter } from "./project-picker.js";
import { mount as mountOnboarding } from "./onboarding.js";
import { mount as mountHome } from "./home.js";
import { createCommander } from "./commands.js";
import { mountStatus, ACTIVE_KEY } from "./status.js";
import { mountKeyboardSheet } from "./keyboard-sheet.js";
import { mountStateTick } from "./state-tick.js";
import { mountFilesRail } from "./file-tree.js";
import { mount as mountSources } from "./sources.js";
import { mountInspector } from "./panes-mount.js";
import { applyBoot, wrapRouter } from "./deeplink.js";
import { mount as mountTabs, wrapTabsRouter } from "./tabs.js";
import { mount as mountNotify } from "./notify-ui.js";
import { mount as mountTerminal } from "./terminal.js";
import { invoke as bridgeInvoke, note as bridgeNote, applyTheme, setLocale } from "./app-bridge.js";
import { createHistory } from "./history.js";
import { makeHomeToggle } from "./home-toggle.js";
import { createSessionBoot } from "./session-boot.js";
import { reportError } from "./page-error-report.js";

// One session-history recorder for the whole window; travel does not feed it.
export const sessionHistory = createHistory();
const byId = (id) => document.getElementById(id);
const listeners = new Set();
export const controls = {};
let router = async () => {};
// State-listener refreshes are not person actions; their failures stay in the status line.
let ambient = 0;

const ctx = {
	invoke,
	emit(keys) {
		ambient += 1;
		try {
			for (const fn of Array.from(listeners)) fn(keys);
		} finally {
			ambient -= 1;
		}
	},
	subscribe(fn) {
		listeners.add(fn);
		return () => listeners.delete(fn);
	},
	command: (name, payload) => router(name, payload),
	state: null,
};

const note = (text) => bridgeNote(ctx, text);

export async function invoke(name, args = {}, options = {}) {
	const answer = await bridgeInvoke(ctx, name, args, { background: ambient > 0, ...options });
	// A created session must exist in the list before its open renders, or the header
	// says "No session" while the transcript is right there.
	if (name === "session.new" && answer?.id) bootSessions.remember(answer);
	return answer;
}
const bootSessions = createSessionBoot({ ctx, controls, history: sessionHistory, invoke });
const { openSession, refreshSessions } = bootSessions;
function travel(direction) {
	const id = direction === "back" ? sessionHistory.back() : sessionHistory.forward();
	if (id) void openSession(id, { record: false });
}

export async function boot() {
	// The boot line is real DOM, not a veil: remove it as soon as mounting starts so the
	// mounted transcript owns the scroll box and nothing shifts around it.
	document.getElementById("boot-shell")?.remove();
	bootSessions.reset();
	setLocale();
	mountState(document.body, ctx);
	controls.poll = mountPoll(byId("app"), ctx);
	// Session controls live with the session in the main header, not in the rail.
	const sessionPane = byId("session-pane");
	mountSidebar(sessionPane ?? byId("sidebar"), ctx);
	mountSessionMenu(byId("session-meta").parentNode, ctx);
	// The Files rail is optional in the small test DOM; boot stays green without it.
	controls.files = mountFilesRail(ctx, byId);
	// Sources reads the transcript already in state. Its rows hand the path to the
	// Files rail, which switches its own tab and opens the existing viewer.
	controls.sources = mountSources(byId("sources-pane"), ctx, {
		openPath: (path, from) => {
			controls.files?.tabs.select("files");
			return controls.files?.tree.open(path, from);
		},
	});
	// The tab strip sits directly above the transcript. No host in the small test DOM: no strip.
	controls.tabs = mountTabs(byId("tab-strip"), ctx, { openSession, stopPoll: () => controls.poll.stop() });
	// The search bar is this lane's element: it lives directly above the transcript.
	const searchBar = document.createElement("div");
	searchBar.id = "search";
	searchBar.hidden = true;
	byId("transcript").parentNode.insertBefore(searchBar, byId("transcript"));
	controls.search = mountSearch(searchBar, ctx);
	controls.search.isOpen = () => !searchBar.hidden;
	controls.transcript = mountTranscript(byId("transcript"), ctx);
	mountOnboarding(byId("onboarding-host"), ctx);
	mountHome(byId("home-host"), ctx);
	mountQueueStrip(byId("queue-strip"), ctx);
	mountComposer(byId("composer"), ctx);
	controls.panes = mountInspector(byId("pane-host"), ctx);
	controls.jobs = mountJobs(byId("jobs-host"), ctx);
	controls.schedule = mountSchedule(byId("schedule-host"), ctx);
	mountApproval(byId("approval-host"), ctx);
	mountRefusal(byId("refusal-host"), ctx);
	mountSettings(byId("settings"), ctx);
	controls.pageZoom = mountPageZoom(); // after Settings: the readout joins the Appearance section
	const settingsPanel = byId("settings");
	controls.settings = mountSettingsOverlay(settingsPanel);
	byId("settings-open").addEventListener("click", () => ctx.command("settings.open"));
	byId("settings-close").addEventListener("click", () => ctx.command("settings.close"));
	// Overlays mount before the key listener so the palette chord has a surface; actions route through the commander.
	controls.palette = mountPalette(byId("palette-host"), ctx);
	controls.modelPicker = mountModelPicker(byId("model-host"), ctx);
	controls.projectPicker = mountProjectPicker(byId("project-picker-host"), ctx);
	const debugHost = byId("debug-host");
	if (debugHost) controls.debug = mountDebugBar(debugHost, ctx);
	controls.app = byId("app");
	// Self-mounting: publishes the one toggle the chord and palette row share.
	controls.terminal = mountTerminal(ctx);
	controls.history = { back: () => travel("back"), forward: () => travel("forward") };
	controls.home = {
		toggle: makeHomeToggle({ ctx, controls, history: sessionHistory }),
		isHome: () => ctx.state.get("activeId") == null,
	};
	mountKeys(document, ctx, controls);
	router = createCommander({
		ctx,
		invoke,
		note,
		controls,
		applyTheme,
		refreshSessions,
		openSession,
	});
	router = wrapRouter(router, { crust: window.crust, invoke, refreshSessions, openSession });
	router = wrapTabsRouter(router, controls.tabs);
	// Outermost: a plain New session opens the recent-project picker, never the
	// folder dialog. A payload with a worktree still takes the native create path.
	router = wrapPickerRouter(router, controls.projectPicker);
	router = bootSessions.gate(router);
	controls.stateTick = mountStateTick({ ctx, invoke, applyTheme, crust: globalThis.window?.crust });
	mountStatus(ctx);
	mountKeyboardSheet(ctx, byId("composer-model"));
	controls.notify = mountNotify(ctx);
	mountMeter(byId("session-meta"), ctx);

	if (!window.crust) {
		note("Bridge unavailable — open this page from crust. No commands can run.");
		return;
	}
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

// A page load starts the app; a test imports the same module and calls boot() with its own DOM.
if (!globalThis.__PERCH_NO_BOOT__) {
	void boot().catch((error) => { reportError(error); note(`Startup failed: ${String(error?.message ?? error)}`); });
}
