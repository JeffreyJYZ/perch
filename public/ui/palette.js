// Command palette. A row never reimplements a button: it carries the command name
// and payload that button already sends through ctx.command. The only keyboard
// listener for the chord lives in keys.js; this file owns the dialog's own keys.

import { insertReference } from "./composer-reference.js";
import { nextProject } from "./cycle.js";

export const ACTIONS = Object.freeze([
	{ label: "New session", command: "session.new" },
	{ label: "Next project", action: nextProject },
	{ label: "Move to background", command: "tab.background" },
	{ label: "Settings", command: "settings.open" },
	{ label: "Search", command: "search.open" },
	{ label: "Compact", command: "command.run", payload: { text: "/compact" } },
	{ label: "Undo", command: "command.run", payload: { text: "/undo" } },
	{ label: "Diff", command: "command.run", payload: { text: "/diff" } },
	{ label: "Toggle theme", command: "theme.toggle" },
	{ label: "Reference session", insert: "reference" },
	{ label: "Model", command: "model.pick" },
	{ label: "About", command: "settings.open", payload: { section: "about" } },
	{ label: "Reload configuration", effect: "config.reload" },
]);

/** Draw a one-line note through view state, the same surface the buttons use. */
function note(ctx, text) {
	const items = [...(ctx.state?.get?.("items") ?? []), { kind: "note", text }];
	ctx.state?.set?.("items", items);
}

/** A backend command whose answer is a note; the failure stays the backend's own sentence. */
async function runEffect(ctx, entry) {
	let answer;
	try {
		answer = await globalThis.window?.crust?.invoke?.(entry.effect);
	} catch (error) {
		note(ctx, error?.message ? String(error.message) : String(error));
		return;
	}
	if (!answer) return;
	note(ctx, `Configuration reloaded: ${answer.servers} servers.`);
}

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

	function mark() {
		rowEls.forEach((row, index) => {
			const on = index === selected;
			row.className = on ? "pick-row pick-active" : "pick-row";
			row.setAttribute("aria-selected", String(on));
		});
		input.setAttribute("aria-activedescendant", rowEls[selected]?.id ?? "");
	}

	function draw() {
		const query = input.value.toLowerCase();
		shown = entries.filter((entry) => entry.label.toLowerCase().includes(query));
		selected = 0;
		rowEls = [];
		const nodes = [];
		let section = "";
		shown.forEach((entry, index) => {
			if (entry.section !== section) {
				section = entry.section;
				const head = document.createElement("div");
				head.className = "pick-section eyebrow";
				head.textContent = section;
				nodes.push(head);
			}
			const row = document.createElement("div");
			row.className = "pick-row";
			row.id = `palette-row-${index}`;
			row.setAttribute("role", "option");
			row.setAttribute("aria-selected", "false");
			const label = document.createElement("span");
			label.textContent = entry.label;
			row.append(label);
			if (entry.running) {
				const running = document.createElement("span");
				running.className = "pick-running";
				running.textContent = "RUNNING";
				row.append(running);
			}
			row.addEventListener("click", () => {
				selected = index;
				mark();
				run();
			});
			rowEls.push(row);
			nodes.push(row);
		});
		list.replaceChildren(...nodes);
		mark();
	}

	function close() {
		if (host.hidden) return;
		host.hidden = true;
		input.setAttribute("aria-expanded", "false");
		input.value = "";
		document.getElementById("prompt")?.focus?.();
	}

	async function run() {
		const entry = shown[selected];
		if (!entry) return;
		close();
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
		await ctx.command(entry.command, entry.payload ?? {});
		// The commander opens the pane; the section key makes settings.js scroll to it.
		if (entry.payload?.section) ctx.state?.set?.("settingsSection", entry.payload.section);
	}

	input.addEventListener("input", draw);
	input.addEventListener("keydown", (event) => {
		if (event.key === "ArrowDown" || event.key === "ArrowUp") {
			event.preventDefault?.();
			if (shown.length) {
				const step = event.key === "ArrowDown" ? 1 : -1;
				selected = (selected + step + shown.length) % shown.length;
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
		entries = entriesOf(ctx);
		draw();
		host.hidden = false;
		input.setAttribute("aria-expanded", "true");
		input.focus?.();
	}

	return { open, close, isOpen: () => !host.hidden, rows: () => rowEls.slice(), input };
}
