// First launch. Shown from real state only: a stored provider key and the session
// list. No dismiss flag, no storage — once a session exists this never renders.
// The draft button and the project rows share one opener: ctx.command("session.new", { worktree }).
import { projectsBlock, stepNotice, welcome } from "./home-empty.js";
import { currentProject } from "./home-steps.js";
import { SETUP_ACTION } from "./setup-notice.js";
import { isFullRedraw, keysInclude } from "./state-keys.js";
import {
	ABOUT_REFUSAL,
	RECENT_LIMIT,
	REFUSAL,
	draftWorktree,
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
	let pending = null;

	function showLine(view, message) {
		view.line.textContent = message;
		view.line.hidden = false;
	}

	function drawProjects(view) {
		if (!view.rowsHost) return;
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
			showLine(view, "No recent projects and no launch project.");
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

	async function loadRecent() {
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
		// Redraw the live panel: settings can land while this read is in flight.
		render();
	}

	// Home (`activeId == null`) keeps its old rule; an open session shows the
	// welcome only while its journal is empty, so the first item gets the pane.
	function wantsWelcome() {
		const activeId = ctx.state?.get?.("activeId") ?? null;
		if (activeId != null) return (ctx.state?.get?.("items") ?? []).length === 0;
		return (ctx.state?.get?.("sessions") ?? []).length === 0;
	}

	function render() {
		if (!root?.replaceChildren) return;
		if (!wantsWelcome()) {
			// Empty already is the common case once items stream in.
			if (root.children?.length) root.replaceChildren();
			return;
		}
		root.replaceChildren();
		const settings = ctx.state?.get?.("settings") ?? null;
		const keyed = Boolean(settings?.keyStored);
		// Projects belong under their own head, and only when there are any.
		const hasProjects = entries.length > 0;
		const project = currentProject(folder, entries);
		const view = Object.assign(
			welcome(settings, keyed ? "New session" : SETUP_ACTION, { project }),
			hasProjects ? projectsBlock() : {},
		);
		if (hasProjects) view.section.append(view.projects);
		view.section.append(view.line);
		// A key/model refusal belongs to the step that fixes it, not to the page foot.
		// Only while the key is actually missing: a notice left over from before the
		// key landed would be a stale refusal on a screen that is now satisfied.
		const notice = ctx.state?.get?.("notice");
		if (
			!keyed &&
			notice &&
			(notice.command === "model.list" ||
				/key is not set|no api key stored/i.test(String(notice.reason ?? "")))
		) {
			view.steps?.children?.[1]?.append(stepNotice(notice));
		}
		// One decision, made by the same helper that labels the button: a satisfied
		// model step can never leave this pointing back at Settings.
		view.action.addEventListener("click", () => ctx.command?.(view.command));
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
			pending = loadRecent();
		}
	}

	ctx.subscribe?.((keys) => {
		if (
			isFullRedraw(keys) ||
			keysInclude(keys, "settings") ||
			keysInclude(keys, "sessions") ||
			keysInclude(keys, "activeId") ||
			keysInclude(keys, "items") ||
			keysInclude(keys, "notice")
		)
			render();
	});
	render();
	return { render };
}
