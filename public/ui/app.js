// The only entry point. Mounts state → poll → sidebar → transcript → composer →
// approval → settings, then routes cross-module actions through ctx.command.
import { mount as mountState } from "./state.js";
import { mount as mountPoll } from "./poll.js";
import { mount as mountSidebar } from "./sidebar.js";
import { mount as mountTranscript } from "./transcript.js";
import { mount as mountSearch } from "./search.js";
import { mount as mountKeys } from "./keys.js";
import { mount as mountJobs } from "./jobs.js";
import { mount as mountSchedule } from "./schedule.js";
import { mount as mountSessionMenu } from "./session-menu.js";
import { mount as mountComposer } from "./composer.js";
import { mount as mountMeter } from "./meter.js";
import { mount as mountApproval } from "./approval.js";
import { mount as mountSettings } from "./settings.js";
import { createCommander } from "./commands.js";

const byId = (id) => document.getElementById(id);
const ACTIVE_KEY = "perch-crust:active";
const listeners = new Set();
const controls = {};
let router = async () => {};

const ctx = {
	invoke,
	emit(keys) {
		for (const fn of Array.from(listeners)) fn(keys);
	},
	subscribe(fn) {
		listeners.add(fn);
		return () => listeners.delete(fn);
	},
	command: (name, payload) => router(name, payload),
	state: null,
};

function note(text) {
	const items = [...(ctx.state?.get("items") ?? []), { kind: "note", text }];
	ctx.state?.set("items", items);
}

function refusedNote(text) {
	const items = ctx.state?.get("items") ?? [];
	const last = items[items.length - 1];
	if (last?.kind === "note" && last.text === text) return;
	note(text);
}

export async function invoke(name, args = {}, options = {}) {
	try {
		// The two-argument form is the app form: `invoke(name, args)` reaches `app.invoke`, which
		// runs `app.command(name)`. Passing "app" as the first argument takes the *plugin* form
		// instead and asks for `app.<name>`, a command no app registers — every call came back
		// `unknown-command` while the bridge, the grants and the handlers were all fine.
		return await window.crust.invoke(name, args);
	} catch (error) {
		const sentence = `${name} refused: ${error?.message ? String(error.message) : String(error)}`;
		if (options.quiet) {
			options.onFailure?.(sentence);
			return undefined;
		}
		ctx.state?.patch({ error: sentence });
		refusedNote(sentence);
		return undefined;
	}
}

function applyTheme(theme) {
	document.documentElement.dataset.theme = theme === "light" ? "light" : "dark";
}

function setLocale() {
	const locale = navigator.language;
	document.documentElement.lang = locale;
	document.documentElement.dir = /^(ar|ckb|dv|fa|he|ku|ps|sd|ug|ur|yi)(?:-|$)/i.test(locale)
		? "rtl"
		: "ltr";
}

async function refreshSessions() {
	const sessions = await invoke("session.list");
	if (sessions) ctx.state.set("sessions", sessions);
}

async function openSession(id) {
	const opened = await invoke("session.open", { id });
	if (!opened) return;
	// session.open already drew the replayed items. Ask for the log's tail so the
	// poll loop does not draw that history a second time; the stored cursor is a floor.
	const tail = await invoke("poll", { id, cursor: Number.MAX_SAFE_INTEGER });
	const stored = controls.poll.cursorFor(id);
	const at = Math.max(stored, tail?.cursor ?? 0);
	ctx.state.reset(opened.items ?? [], at);
	ctx.state.set("activeId", id);
	controls.poll.start(id, at);
}

function watchState() {
	ctx.subscribe((keys) => {
		if (keys.includes("streamLine")) byId("stream-line").textContent = ctx.state.get("streamLine");
		if (keys.includes("error")) byId("banner").textContent = ctx.state.get("error");
		if (keys.includes("turn")) {
			const running = ctx.state.get("turn") === "running";
			byId("turn-state").textContent = running ? "running" : "idle";
			byId("turn-state").dataset.running = String(running);
		}
		if (keys.includes("activeId")) {
			try {
				sessionStorage.setItem(ACTIVE_KEY, ctx.state.get("activeId") ?? "");
			} catch {
				// Storage is a convenience, not a requirement.
			}
		}
		if (keys.includes("activeId") || keys.includes("sessions")) {
			const meta = (ctx.state.get("sessions") ?? []).find(
				(session) => session.id === ctx.state.get("activeId"),
			);
			byId("session-title").textContent = meta?.title ?? "No session";
			byId("session-meta").textContent = meta
				? `${meta.model} · ${meta.worktree}`
				: "Pick a folder to begin.";
		}
	});
}

export async function boot() {
	setLocale();
	mountState(document.body, ctx);
	controls.poll = mountPoll(byId("app"), ctx);
	// Session controls live with the session in the main header, not in the rail.
	mountSidebar(byId("sidebar"), ctx);
	mountSessionMenu(byId("session-meta").parentNode, ctx);
	// The search bar is this lane's element: it lives directly above the transcript.
	const searchBar = document.createElement("div");
	searchBar.id = "search";
	searchBar.hidden = true;
	byId("transcript").parentNode.insertBefore(searchBar, byId("transcript"));
	controls.search = mountSearch(searchBar, ctx);
	mountTranscript(byId("transcript"), ctx);
	mountComposer(byId("composer"), ctx);
	controls.jobs = mountJobs(byId("jobs-host"), ctx);
	controls.schedule = mountSchedule(byId("schedule-host"), ctx);
	mountApproval(byId("approval-host"), ctx);
	mountSettings(byId("settings"), ctx);
	controls.settings = {
		open: () => {
			byId("settings").hidden = false;
		},
		close: () => {
			byId("settings").hidden = true;
		},
	};
	byId("settings-open").addEventListener("click", () => ctx.command("settings.open"));
	byId("settings-close").addEventListener("click", () => ctx.command("settings.close"));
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
	watchState();
	mountMeter(byId("session-meta"), ctx);

	if (!window.crust) {
		note("Bridge unavailable — open this page from crust. No commands can run.");
		return;
	}
	await window.crust.ready;
	const [settings, models, sessions] = await Promise.all([
		invoke("settings.get"),
		invoke("model.list"),
		invoke("session.list"),
	]);
	if (settings) {
		ctx.state.set("settings", settings);
		applyTheme(settings.theme);
	}
	if (models) ctx.state.set("models", models);
	if (sessions) ctx.state.set("sessions", sessions);

	let wanted = null;
	try {
		wanted = sessionStorage.getItem(ACTIVE_KEY);
	} catch {
		// Storage is a convenience, not a requirement.
	}
	const first =
		wanted && sessions?.some((session) => session.id === wanted) ? wanted : sessions?.[0]?.id;
	if (first) await openSession(first);
	else note("No sessions yet. Choose New session and pick a folder to begin.");
}

// A page load starts the app; a test imports the same module and calls boot() with its own DOM.
if (!globalThis.__PERCH_NO_BOOT__) {
	void boot().catch((error) => note(`Startup failed: ${String(error?.message ?? error)}`));
}
