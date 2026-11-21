// Command palette. A row never reimplements a button: it carries the command name
// and payload that button already sends through ctx.command. The only keyboard
// listener for the chord lives in keys.js; this file owns the dialog's own keys.

import { insertReference } from "./composer-reference.js";
import { mount as mountFileQuickOpen } from "./file-quick-open.js";
import { nextProject } from "./cycle.js";
import { mount as mountMcpDialog } from "./mcp-dialog.js";
import { createCommandSearch } from "./palette-commands.js";
import { runEffect } from "./palette-effect.js";
import { createFileSearch, drawRows, fileEntries } from "./palette-files.js";
import { mount as mountSessionSearch } from "./session-search.js";

export const ACTIONS = Object.freeze([
	{ label: "New session", command: "session.new" },
	{ label: "Next project", action: nextProject },
	{ label: "Move to background", command: "tab.background" },
	{ label: "Settings", command: "settings.open" },
	{ label: "Search", command: "search.open" },
	{ label: "Search all sessions", action: (ctx) => ctx.sessionSearch?.open?.() },
	// Same native dialog the Files rail uses; palette mounts it and publishes on ctx.
	{ label: "Go to file…", action: (ctx) => ctx.fileQuickOpen?.open?.() },
	// The same toggle the chord calls; app.js publishes it on ctx at mount time.
	{ label: "Terminal", action: (ctx) => ctx.terminal?.toggle?.() },
	// The View → Review pane row and this row park the same page action on the commander.
	{ label: "Review pane", command: "review.toggle" },
	{ label: "Compact", command: "command.run", payload: { text: "/compact" } },
	{ label: "Undo", command: "command.run", payload: { text: "/undo" } },
	{ label: "Diff", command: "command.run", payload: { text: "/diff" } },
	{ label: "Toggle theme", command: "theme.toggle" },
	{ label: "Reference session", insert: "reference" },
	{ label: "Model", command: "model.pick" },
	// Same command the mod+. chord calls; one settings view feeds the composer control.
	{ label: "Cycle agent (Build / Plan)", command: "mode.cycle" },
	{ label: "MCP servers", command: "mcp.open" },
	{ label: "About", command: "settings.open", payload: { section: "about" } },
	{ label: "Reload configuration", effect: "config.reload" },
]);

function entriesOf(ctx) {
	const actions = ACTIONS.map((action) => ({ section: "Actions", ...action }));
	const active = ctx.state.get("activeId");
	const running = ctx.state.get("turn") === "running";
	const sessions = (ctx.state.get("sessions") ?? []).map((session) => ({
		section: "Sessions",
		label: `${session.title} · ${session.worktree}`,
		command: "session.open",
		payload: { id: session.id },
		running: running && session.id === active,
	}));
	return [...actions, ...sessions];
}

export function mount(host, ctx) {
	// Native top-layer dialog: publish it on ctx so the commander's mcp.open case
	// needs no app.js wiring. The palette stays open and is its focus return.
	const mcpHost = globalThis.document?.body ?? host.parentNode ?? host;
	const mcpDialog = mountMcpDialog(mcpHost, ctx);
	ctx.mcpDialog = mcpDialog;
	ctx.sessionSearch = mountSessionSearch(ctx);
	ctx.fileQuickOpen = mountFileQuickOpen(mcpHost, ctx);

	const dialog = document.createElement("div");
	dialog.className = "pick-dialog";
	dialog.setAttribute("role", "dialog");
	dialog.setAttribute("aria-modal", "true");
	dialog.setAttribute("aria-label", "Command palette");

	const input = document.createElement("input");
	input.type = "search";
	input.className = "pick-input";
	input.placeholder = "Filter commands and sessions";
	input.setAttribute("role", "combobox");
	input.setAttribute("aria-label", "Filter commands");
	input.setAttribute("aria-autocomplete", "list");
	input.setAttribute("aria-expanded", "false");

	const list = document.createElement("div");
	list.className = "pick-list";
	list.id = "palette-list";
	list.setAttribute("role", "listbox");
	list.setAttribute("aria-label", "Commands and sessions");
	input.setAttribute("aria-controls", list.id);

	dialog.append(input, list);
	host.append(dialog);
	host.hidden = true;

	let entries = [];
	let shown = [];
	let rowEls = [];
	let selected = 0;
	const search = createFileSearch(ctx, { delay: ctx.searchDelay, isOpen: () => !host.hidden });
	const commandSearch = createCommandSearch(ctx, { actions: ACTIONS, delay: ctx.searchDelay, isOpen: () => !host.hidden });

	function mark() {
		rowEls.forEach((row, index) => {
			const on = index === selected;
			row.className = on ? "pick-row pick-active" : "pick-row";
			row.setAttribute("aria-selected", String(on));
			if (shown[index]?.reference) {
				row.classList.add("pick-reference");
				row.setAttribute("aria-disabled", "true");
			}
		});
		input.setAttribute("aria-activedescendant", rowEls[selected]?.id ?? "");
	}

	function draw() {
		const query = input.value;
		const all = entries.concat(commandSearch.entries(), fileEntries(search.paths()));
		shown = all.filter(
			(entry) => entry.raw || entry.label.toLowerCase().includes(query.toLowerCase()),
		);
		selected = 0;
		rowEls = drawRows(list, shown, query, (index) => {
			if (shown[index]?.reference) return;
			selected = index;
			mark();
			void run();
		});
		mark();
	}

	function close() {
		if (host.hidden) return;
		search.cancel();
		commandSearch.cancel();
		host.hidden = true;
		input.setAttribute("aria-expanded", "false");
		input.value = "";
		document.getElementById("prompt")?.focus?.();
	}

	async function run() {
		const entry = shown[selected];
		if (!entry || entry.reference) return;
		const modal = entry.command === "mcp.open";
		if (!modal) close();
		if (typeof entry.action === "function") {
			await entry.action(ctx);
			return;
		}
		if (entry.insert === "reference") {
			insertReference(ctx);
			return;
		}
		if (entry.effect) {
			await runEffect(ctx, entry);
			return;
		}
		if (modal) input.focus?.();
		await ctx.command(entry.command, entry.payload ?? {});
		// The commander opens the pane; the section key makes settings.js scroll to it.
		if (entry.payload?.section) ctx.state?.set?.("settingsSection", entry.payload.section);
	}

	input.addEventListener("input", () => {
		draw();
		commandSearch.query(input.value, () => draw());
		search.query(input.value, () => draw());
	});
	input.addEventListener("keydown", (event) => {
		if (event.key === "ArrowDown" || event.key === "ArrowUp") {
			event.preventDefault?.();
			if (shown.length) {
				const step = event.key === "ArrowDown" ? 1 : -1;
				// Reference rows carry no action; the arrow walk steps over them.
				let next = selected;
				do {
					next = (next + step + shown.length) % shown.length;
				} while (shown[next]?.reference && next !== selected);
				selected = next;
				mark();
			}
		} else if (event.key === "Enter") {
			event.preventDefault?.();
			run();
		} else if (event.key === "Escape") {
			event.preventDefault?.();
			close();
		} else if (event.key === "Tab") {
			// The dialog keeps focus on its combobox: Tab never walks back into the page.
			event.preventDefault?.();
			input.focus?.();
		}
	});

	function open() {
		input.value = "";
		search.reset();
		entries = entriesOf(ctx);
		draw();
		host.hidden = false;
		input.setAttribute("aria-expanded", "true");
		input.focus?.();
	}

	return { open, close, isOpen: () => !host.hidden, rows: () => rowEls.slice(), input, mcpDialog };
}
