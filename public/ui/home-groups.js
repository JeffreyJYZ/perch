// Pure helpers for the home landing: project labels from projects.list, time
// groups from each session's own timestamp, and the recently-closed resolver.
// No DOM and no command of its own — the mount owns the redraw.

const COLORS = ["blue", "green", "amber"];
let saved = {};
let invokeFn = null;
let loaded = null;

/** Tests inject a fake invoke; the page falls back to the bridge already injected. */
export function setHomeProjectsInvoke(fn) {
	invokeFn = typeof fn === "function" ? fn : null;
	loaded = null;
}

export function resetHomeProjects() {
	saved = {};
	invokeFn = null;
	loaded = null;
}

function normalize(map) {
	const out = {};
	for (const [key, value] of Object.entries(
		map && typeof map === "object" ? map : {},
	)) {
		const raw = value && typeof value === "object" ? value : {};
		const entry = {};
		if (typeof raw.name === "string" && raw.name.trim())
			entry.name = raw.name.trim();
		if (COLORS.includes(raw.color)) entry.color = raw.color;
		if (Object.keys(entry).length) out[key] = entry;
	}
	return out;
}

function call() {
	const crust = globalThis.window?.crust;
	const invoke =
		invokeFn ??
		(crust && typeof crust.invoke === "function"
			? crust.invoke.bind(crust)
			: null);
	return invoke ? invoke("projects.list", {}) : Promise.resolve(undefined);
}

/** One read per page; a refusal leaves the folder basenames in place. */
export function loadHomeProjects() {
	if (!loaded) {
		loaded = call()
			.then((answer) => {
				saved = normalize(answer?.projects);
			})
			.catch(() => {});
	}
	return loaded;
}

export function basename(path) {
	const clean = String(path ?? "").replace(/[\\/]+$/, "");
	return clean ? (clean.split(/[\\/]/).pop() ?? "") : "";
}

const CAPTURE_DIR = /capture-\d+-\d+/i;

/** A worktree is a harness detail, not a project name: strip capture folders and
 *  `worktrees/<repo>/<branch>` down to the repository name. One helper, every label. */
export function worktreeName(worktree) {
	const parts = String(worktree ?? "")
		.replace(/[\\/]+$/, "")
		.split(/[\\/]/)
		.filter(Boolean);
	if (!parts.length) return "Other";
	const capture = parts.findIndex((part) => CAPTURE_DIR.test(part));
	if (capture > 0) return parts[capture - 1];
	const worktrees = parts.lastIndexOf("worktrees");
	if (worktrees > 0 && parts[worktrees + 1]) return parts[worktrees + 1];
	return parts[parts.length - 1];
}

/** Saved name wins; a missing or unnamed project reads as its human worktree name. */
export function projectName(worktree) {
	return saved[worktree]?.name || worktreeName(worktree);
}

export function projectColor(worktree) {
	const color = saved[worktree]?.color;
	return COLORS.includes(color) ? color : null;
}

export function recency(session) {
	const value = Number(session?.updatedAt ?? session?.createdAt);
	return Number.isFinite(value) && value > 0 ? value : 0;
}

function dayKey(ms) {
	const d = new Date(ms);
	return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

export function timeGroup(session, now = Date.now()) {
	const time = recency(session);
	if (!time) return "Earlier";
	const key = dayKey(time);
	if (key === dayKey(now)) return "Today";
	if (key === dayKey(now - 86_400_000)) return "Yesterday";
	return "Earlier";
}

/** Recently-closed ids resolve to titles from the session list; gone ids are skipped. */
export function recentlyClosed(recent, sessions, limit = 5) {
	const out = [];
	for (const id of recent.slice(0, limit)) {
		const session = sessions.find((s) => s.id === id);
		if (session) out.push(session);
	}
	return out;
}

export function relativeTime(when, now = Date.now()) {
	const time = Number(when);
	if (!Number.isFinite(time) || time <= 0) return "";
	const secs = Math.max(0, Math.floor((now - time) / 1000));
	if (secs < 60) return "just now";
	const mins = Math.floor(secs / 60);
	if (mins < 60) return `${mins}m ago`;
	const hours = Math.floor(mins / 60);
	if (hours < 24) return `${hours}h ago`;
	const days = Math.floor(hours / 24);
	if (days === 1) return "yesterday";
	if (days < 7) return `${days}d ago`;
	const weeks = Math.floor(days / 7);
	return weeks < 5 ? `${weeks}w ago` : `${Math.floor(days / 30)}mo ago`;
}
