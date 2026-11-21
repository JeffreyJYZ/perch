// File-row actions. One popover menu serves every row; the path stays row-owned and
// every read goes through the Files rail's confined command. A refused or truncated
// read ends here — one warn line, no save panel, no rail note.
import { parentDir } from "./command-support.js";
import { createPreview } from "./file-preview.js";

export const ACTIONS = ["Reveal in Finder", "Copy path", "Download copy…", "Preview"];

let stylesLinked = false;
function linkStyles() {
	if (stylesLinked || !globalThis.document?.head) return;
	stylesLinked = true;
	const link = globalThis.document.createElement("link");
	link.rel = "stylesheet";
	link.href = "/ui/file-actions.css";
	globalThis.document.head.appendChild(link);
}

/** Worktree-relative parent and basename, reusing the rail's one separator rule. */
export function parts(path) {
	const dir = parentDir(path);
	const parent = dir === path ? "" : dir; // a root-level row has no directory segment
	return { parent, name: path.slice(parent ? parent.length + 1 : 0) };
}

export function absoluteDirectory(worktree, path) {
	const base = String(worktree).replace(/[\\/]+$/, "");
	const { parent } = parts(path);
	return parent ? `${base}/${parent}` : base;
}

const sentence = (error) => String(error?.message ?? error);

const worktreeOf = (ctx) =>
	(ctx?.state?.get("sessions") ?? []).find((s) => s?.id === ctx?.state?.get("activeId"))?.worktree;

/** The three actions a file row offers. `warn` is one line, never a rail note. */
export function createFileActions({
	ctx,
	note = () => {},
	warn = (line) => console.warn(line),
	crust,
	clipboard,
}) {
	const plugin = crust ?? globalThis.window?.crust;
	const paste = clipboard ?? globalThis.navigator?.clipboard;
	const activeId = () => ctx?.state?.get("activeId") ?? "";

	async function reveal(path) {
		const worktree = worktreeOf(ctx);
		if (!worktree) return void warn("Reveal refused: this session has no worktree.");
		try {
			await plugin?.invoke("opener", "openPath", { path: absoluteDirectory(worktree, path) });
		} catch (error) {
			warn(`Reveal refused: ${sentence(error)}`);
		}
	}

	async function copyPath(path) {
		try {
			await paste?.writeText(path);
			note(`Copied path ${path}.`);
		} catch (error) {
			note(`Copy path failed: ${sentence(error)}.`);
		}
	}

	async function download(path) {
		// Read before the panel: a binary or refused read must never open a save dialog.
		const answer = await ctx?.invoke(
			"file.read",
			{ id: activeId(), path },
			{ quiet: true, onFailure: warn },
		);
		if (!answer || answer.ok === false) {
			if (answer?.ok === false) warn(`Download refused: ${answer.reason}`);
			return;
		}
		const { name } = parts(path);
		if (answer.truncated) return void warn(`Download refused: ${name} is truncated.`);
		try {
			const picked = await plugin?.invoke("dialog", "savePanel", { suggestedName: name });
			const target = picked?.paths?.[0];
			if (!target) return; // cancelled: no write, no status line
			await plugin?.invoke("fs", "writeTextFile", { path: target, contents: answer.text ?? "" });
			note(`Downloaded ${name} to ${target}.`);
		} catch (error) {
			warn(`Download refused: ${sentence(error)}`);
		}
	}

	return { reveal, copyPath, download };
}

// One menu per ctx. A row keeps only its path and its two entry points.
const menus = new WeakMap();
const CLASSES = ["file-action-reveal", "file-action-copy", "file-action-download", "file-action-preview"];

function build() {
	linkStyles();
	const anchor = globalThis.document.createElement("div");
	anchor.className = "file-action-anchor";
	const menu = globalThis.document.createElement("div");
	menu.className = "file-actions-menu";
	menu.setAttribute("popover", "auto");
	menu.setAttribute("aria-label", "File actions");
	const group = globalThis.document.createElement("div");
	group.setAttribute("focusgroup", "menu nomemory");
	const buttons = ACTIONS.map((label, i) => {
		const button = globalThis.document.createElement("button");
		button.type = "button";
		button.className = CLASSES[i];
		button.textContent = label;
		group.append(button);
		return button;
	});
	menu.append(group);
	globalThis.document.body.append(anchor, menu);
	if (typeof menu.showPopover !== "function") menu.hidden = true; // page-unit DOM fallback
	// WebKit has no native focusgroup: install the arrow-key contract ourselves.
	if (typeof HTMLElement !== "undefined" && !("focusGroup" in HTMLElement.prototype)) {
		group.setAttribute("role", "menu");
		for (const button of buttons) button.setAttribute("role", "menuitem");
		group.addEventListener("keydown", (event) => {
			const at = buttons.indexOf(globalThis.document.activeElement);
			const next =
				event.key === "Home" ? 0
				: event.key === "End" ? buttons.length - 1
				: event.key === "ArrowDown" ? (at + 1) % buttons.length
				: event.key === "ArrowUp" ? (at - 1 + buttons.length) % buttons.length : -1;
			if (at < 0 || next < 0) return;
			event.preventDefault();
			buttons[next].focus();
		});
	}
	return { anchor, menu, buttons, path: "", trigger: null };
}

function open(state, path, trigger, event = {}) {
	state.path = path;
	state.row = trigger?.parent ?? null; // the ⋯ button's parent is the row, in DOM and test DOM
	state.trigger = trigger;
	const { clientX: x, clientY: y } = event;
	if (Number.isFinite(x) && Number.isFinite(y)) {
		state.anchor.style.left = `${x}px`;
		state.anchor.style.top = `${y}px`;
	}
	if (typeof state.menu.showPopover === "function") {
		state.menu.showPopover({ source: Number.isFinite(x) ? state.anchor : trigger });
	} else {
		state.menu.hidden = false; // page-unit DOM has no popover implementation
	}
	if (event.detail === 0 && !Number.isFinite(x)) state.buttons[0].focus(); // keyboard open enters
}

function close(state) {
	if (typeof state.menu.hidePopover === "function") state.menu.hidePopover();
	else state.menu.hidden = true;
	state.trigger?.focus();
}

/** Right-click a file row, or use its ⋯ button, to reach the same three actions. */
export function mountRowActions(row, path, ctx, note, warn) {
	let state = menus.get(ctx);
	if (!state) {
		state = build();
		const actions = createFileActions({ ctx, note, warn });
		const preview = createPreview({
			worktreeOf: () => worktreeOf(ctx),
			toAbsolute: (worktree, path) => `${absoluteDirectory(worktree, path)}/${parts(path).name}`,
			rowOf: () => state.row,
		});
		const run = [actions.reveal, actions.copyPath, actions.download, preview.show];
		state.buttons.forEach((button, i) =>
			button.addEventListener("click", () => {
				close(state);
				void run[i](state.path);
			}),
		);
		menus.set(ctx, state);
	}
	const more = globalThis.document.createElement("button");
	more.type = "button";
	more.className = "file-more";
	more.textContent = "⋯";
	more.setAttribute("aria-label", `Actions for ${path}`);
	more.addEventListener("click", (event) => {
		event.stopPropagation();
		open(state, path, more, event);
	});
	row.addEventListener("contextmenu", (event) => {
		event.preventDefault();
		open(state, path, more, event); // restore focus to the focusable ⋯, not the <li>
	});
	row.append(more);
	return { more };
}
