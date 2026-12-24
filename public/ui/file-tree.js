// Files rail and viewer. The browser never invents a path: every row carries the
// worktree-relative path the backend returned, and every read goes back through the
// same confined command. Refusals are drawn here, never dropped into the transcript.
import { mountRowActions } from "./file-actions.js";
import { keysInclude } from "./state-keys.js";

const TRUNCATED_NOTE = "Showing the first 512 KiB.";
const EMPTY_NOTE = "This directory is empty. Choose another directory in the Files rail.";

function el(tag, cls, text) {
	const node = document.createElement(tag);
	if (cls) node.className = cls;
	if (text !== undefined) node.textContent = text;
	return node;
}

export function mountRailTabs(parts, onSwitch) {
	const { rail, sessionsTab, filesTab, sessionPane, filePane, sourcesTab, sourcesPane } = parts;
	function select(which) {
		const files = which === "files";
		const sources = which === "sources";
		sessionsTab.className = files || sources ? "rail-tab" : "rail-tab is-active is-underlined";
		filesTab.className = files ? "rail-tab is-active is-underlined" : "rail-tab";
		sessionsTab.setAttribute("aria-selected", String(!files && !sources));
		filesTab.setAttribute("aria-selected", String(files));
		sessionPane.hidden = files || sources;
		filePane.hidden = !files;
		if (sourcesTab) {
			sourcesTab.className = sources ? "rail-tab is-active is-underlined" : "rail-tab";
			sourcesTab.setAttribute("aria-selected", String(sources));
		}
		if (sourcesPane) sourcesPane.hidden = !sources;
		if (rail) rail.dataset.rail = which;
		onSwitch?.(which);
	}
	sessionsTab.addEventListener("click", () => select("sessions"));
	filesTab.addEventListener("click", () => select("files"));
	sourcesTab?.addEventListener("click", () => select("sources"));
	select("sessions");
	return { select };
}

function buildViewer() {
	const panel = el("aside", "file-viewer");
	panel.setAttribute("aria-label", "File viewer");
	const head = el("div", "file-viewer-head");
	const path = el("span", "file-viewer-path");
	const close = el("button", "ghost", "Close");
	close.type = "button";
	head.append(path, close);
	const truncated = el("p", "file-viewer-note", TRUNCATED_NOTE);
	const pre = el("pre", "file-viewer-code");
	pre.setAttribute("role", "region");
	pre.setAttribute("aria-label", "File contents");
	pre.tabIndex = 0;
	const code = el("code");
	pre.append(code);
	panel.append(head, truncated, pre);
	return { panel, path, close, truncated, pre, code };
}

/** One numbered line per source line; a single <code> keeps a large file cheap. */
function numbered(text) {
	const lines = text.replace(/\n$/, "").split("\n");
	const width = String(lines.length).length;
	return lines.map((line, i) => `${String(i + 1).padStart(width, " ")} │ ${line}`).join("\n");
}

export function mount(root, ctx) {
	const list = el("ul", "file-list");
	list.setAttribute("aria-label", "Files in this worktree");
	const note = el("p", "control-note file-note");
	note.setAttribute("aria-live", "polite");
	root.append(list, note);

	const viewer = buildViewer();
	(document.getElementById("file-viewer-host") ?? document.body).append(viewer.panel);
	viewer.panel.hidden = true;
	let sessionId = "";
	let trigger = null;

	function refusal(answer) {
		note.textContent = answer && answer.ok === false && typeof answer.reason === "string"
			? answer.reason
			: "";
		return answer && answer.ok === false;
	}

	function row(entry, base) {
		const path = base === "." || base === "" ? entry.name : `${base}/${entry.name}`;
		if (entry.kind === "dir") {
			const details = el("details", "file-dir");
			const summary = el("summary", "file-row file-row-dir");
			summary.append(el("span", "file-caret", "▸"), el("span", "file-name", entry.name));
			const kids = el("ul", "file-list file-children");
			let loaded = false;
			details.addEventListener("toggle", async () => {
				if (!details.open || loaded) return;
				loaded = true;
				const answer = await ctx.invoke("file.list", { id: sessionId, path });
				if (refusal(answer)) return;
				draw(kids, answer?.entries ?? [], path);
			});
			details.append(summary, kids);
			return details;
		}
		const li = el("li", "file-row file-row-file");
		const open = el("button", "file-name file-open", entry.name);
		open.type = "button";
		open.addEventListener("click", () => void show(path, open));
		li.append(el("span", "file-caret", "·"), open);
		mountRowActions(li, path, ctx, note);
		return li;
	}

	function draw(target, entries, base) {
		note.textContent = "";
		target.replaceChildren(...entries.map((entry) => row(entry, base)));
		if (entries.length === 0) target.append(el("li", "file-empty", EMPTY_NOTE));
	}

	async function load() {
		const active = ctx.state?.get("activeId");
		if (!active) {
			note.textContent = "";
			list.replaceChildren(el("li", "file-empty", "Open a session to browse its worktree."));
			return;
		}
		sessionId = active;
		const answer = await ctx.invoke("file.list", { id: sessionId, path: "" });
		if (refusal(answer)) return;
		draw(list, answer?.entries ?? [], answer?.path ?? ".");
	}

	async function show(path, from) {
		// A Sources row can open a file before the Files pane's lazy load has set
		// the id, so the viewer always reads with the session now in state.
		const active = ctx.state?.get("activeId");
		if (active) sessionId = active;
		const answer = await ctx.invoke("file.read", { id: sessionId, path });
		if (refusal(answer)) return;
		trigger = from;
		viewer.path.textContent = answer?.path ?? path;
		viewer.truncated.hidden = answer?.truncated !== true;
		viewer.truncated.textContent = answer?.truncated ? TRUNCATED_NOTE : "";
		viewer.code.textContent = numbered(answer?.text ?? "");
		viewer.panel.hidden = false;
		viewer.close.focus();
	}

	function close() {
		if (viewer.panel.hidden) return;
		viewer.panel.hidden = true;
		trigger?.focus();
		trigger = null;
	}

	viewer.close.addEventListener("click", close);
	document.addEventListener("keydown", (event) => {
		if (event.key === "Escape" && !viewer.panel.hidden) {
			event.preventDefault();
			close();
		}
	});
	if (typeof ctx.subscribe === "function") {
		ctx.subscribe((keys) => {
			if (keysInclude(keys, "activeId") && !root.hidden) void load();
		});
	}
	return { load, open: show, close, viewer };
}

/** The whole rail in one call, so app.js stays a wiring list. A small test DOM has no pane. */
export function mountFilesRail(ctx, byId) {
	const filePane = byId("file-pane");
	if (!filePane) return null;
	const tree = mount(filePane, ctx);
	const tabs = mountRailTabs(
		{
			rail: byId("sidebar"),
			sessionsTab: byId("rail-sessions"),
			filesTab: byId("rail-files"),
			sourcesTab: byId("rail-sources"),
			sessionPane: byId("session-pane"),
			filePane,
			sourcesPane: byId("sources-pane"),
		},
		(which) => {
			if (which === "files") void tree.load();
		},
	);
	return { tree, tabs };
}
