// First launch. Shown from real state only: a stored provider key and the session
// list. No dismiss flag, no storage — once a session exists this never renders.
// The draft button and the project rows share one opener: ctx.command("session.new", { worktree }).
import { isFullRedraw, keysInclude } from "./state-keys.js";
import {
	ABOUT_REFUSAL,
	RECENT_LIMIT,
	REFUSAL,
	STEPS,
	draftWorktree,
	panel,
	projectRow,
} from "./onboarding-parts.js";

export { draftWorktree } from "./onboarding-parts.js";

export function mount(root, ctx, { launchFolder } = {}) {
	// An explicit launch folder (option or ctx) wins; only its absence asks about.get.
	let folder =
		typeof launchFolder === "string"
			? launchFolder
			: typeof ctx?.launchFolder === "string"
				? ctx.launchFolder
				: "";
	let entries = [];
	let lineMessage = "";
	let asked = false;
	let askedAbout = false;
	let generation = 0;
	let pending = null;

	function showLine(view, message) {
		view.line.textContent = message;
		view.line.hidden = false;
	}

	function drawProjects(view) {
		view.rowsHost.replaceChildren(
			...entries
				.slice(0, RECENT_LIMIT)
				.map((entry) => projectRow(entry.worktree, (worktree) => start(view, worktree))),
		);
	}

	async function start(view, worktree) {
		if (lineMessage) {
			showLine(view, lineMessage);
			return;
		}
		if (typeof worktree !== "string" || !worktree) {
			showLine(view, "No recent worktree and no launch folder.");
			return;
		}
		try {
			await ctx.command?.("session.new", { worktree });
		} catch (error) {
			showLine(view, String(error?.message ?? error));
		}
	}

	async function loadLaunchFolder() {
		if (askedAbout || folder) return;
		askedAbout = true;
		let answer;
		try {
			// quiet: a refusal draws one panel line, never a transcript note.
			answer = await ctx.invoke("about.get", {}, { quiet: true, onFailure() {} });
		} catch {
			answer = undefined;
		}
		if (!answer || typeof answer.cwd !== "string" || !answer.cwd) {
			lineMessage = ABOUT_REFUSAL;
			return;
		}
		folder = answer.cwd;
	}

	async function loadRecent(view, token) {
		let answer;
		try {
			// quiet: a refusal draws one panel line, never a transcript note.
			answer = await ctx.invoke("worktree.recent", {}, { quiet: true, onFailure() {} });
		} catch {
			answer = undefined;
		}
		if (!answer || answer.ok === false) {
			lineMessage = REFUSAL;
		} else {
			entries = (Array.isArray(answer.entries) ? answer.entries : []).filter(
				(entry) => entry && typeof entry.worktree === "string" && entry.worktree,
			);
			if (entries.length === 0) await loadLaunchFolder();
		}
		if (token !== generation) return;
		if (lineMessage) showLine(view, lineMessage);
		else drawProjects(view);
	}

	function render() {
		if (!root?.replaceChildren) return;
		generation += 1;
		root.replaceChildren();
		const sessions = ctx.state?.get?.("sessions") ?? [];
		if (sessions.length > 0) return;
		const keyed = Boolean(ctx.state?.get?.("settings")?.keyStored);
		const rows = keyed ? [["01", "Choose New session and pick a folder to begin."]] : STEPS;
		const view = panel(rows, keyed ? "New session" : "Open settings");
		view.action.addEventListener("click", () =>
			ctx.command?.(keyed ? "session.new" : "settings.open"),
		);
		view.draft.addEventListener("click", () =>
			void (async () => {
				if (pending) await pending;
				await start(view, draftWorktree(entries, folder));
			})(),
		);
		if (lineMessage) showLine(view, lineMessage);
		drawProjects(view);
		root.append(view.section);
		if (!asked && typeof ctx.invoke === "function") {
			asked = true;
			pending = loadRecent(view, generation);
		}
	}

	ctx.subscribe?.((keys) => {
		if (
			isFullRedraw(keys) ||
			keysInclude(keys, "settings") ||
			keysInclude(keys, "sessions")
		)
			render();
	});
	render();
	return { render };
}
