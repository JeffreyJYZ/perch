// Shared fake-DOM harness for the onboarding lane. No app launch, no network.
import { make } from "./test-dom.js";
import { mount } from "./onboarding.js";

/** Let the queued worktree.recent / about.get promises settle before asserting. */
export const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

export function harness({
	sessions = [],
	activeId = null,
	keyStored = false,
	baseUrl = "",
	model = "",
	entries = [],
	launchFolder = "",
	recentRefusal = false,
	aboutCwd = "",
	aboutRefusal = false,
	notice = null,
} = {}) {
	const root = make("div");
	const listeners = new Set();
	const commands = [];
	const invokes = [];
	const notes = [];
	const settings = { keyStored, baseUrl, model };
	const state = {
		get(key) {
			if (key === "sessions") return sessions;
			if (key === "activeId") return activeId;
			if (key === "settings") return settings;
			if (key === "items") return notes;
			if (key === "notice") return notice;
			return undefined;
		},
	};
	const ctx = {
		state,
		launchFolder,
		subscribe(fn) {
			listeners.add(fn);
			return () => listeners.delete(fn);
		},
		command: (name, payload) => commands.push(payload === undefined ? name : [name, payload]),
		async invoke(name, args, options) {
			invokes.push([name, args, options]);
			if (name === "worktree.recent") {
				if (recentRefusal) throw new Error("worktree.recent refused: boom");
				return { ok: true, entries };
			}
			if (name === "about.get") {
				if (aboutRefusal) throw new Error("about.get refused: boom");
				return { ok: true, cwd: aboutCwd };
			}
			return undefined;
		},
	};
	const view = mount(root, ctx);
	return {
		root,
		commands,
		invokes,
		notes,
		view,
		setSessions(value) {
			sessions = value;
			for (const fn of [...listeners]) fn(["sessions"]);
		},
		setKey(value) {
			keyStored = value;
			settings.keyStored = value;
			for (const fn of [...listeners]) fn(["settings"]);
		},
		setActive(id) {
			activeId = id;
			for (const fn of [...listeners]) fn(["activeId"]);
		},
		setItems(value) {
			notes.splice(0, notes.length, ...(Array.isArray(value) ? value : []));
			for (const fn of [...listeners]) fn(["items"]);
		},
		setNotice(value) {
			notice = value;
			for (const fn of [...listeners]) fn(["notice"]);
		},
	};
}
