// MCP servers dialog. A second entry to the settings pane's own operations: the
// pane is mounted here, so toggles, two-press Remove and settings.save are the
// same code the Settings window uses. Native <dialog> owns Esc and top layer.

import { mount as mountMcpPane } from "./mcp-pane.js";

const STYLE_ID = "mcp-dialog-styles";

function reason(e) {
	if (e == null) return "request failed";
	return typeof e === "string" ? e : e.message || String(e);
}

function ensureStyles(doc) {
	if (!doc?.head || !doc.createElement) return;
	if (typeof doc.getElementById === "function" && doc.getElementById(STYLE_ID)) return;
	const link = doc.createElement("link");
	link.id = STYLE_ID;
	link.rel = "stylesheet";
	link.href = "/ui/mcp-dialog.css";
	doc.head.appendChild(link);
}

export function mount(host, ctx) {
	const doc = globalThis.document;
	ensureStyles(doc);
	const dialog = doc.createElement("dialog");
	dialog.className = "mcp-dialog";
	const heading = doc.createElement("h2");
	heading.id = "mcp-dialog-title";
	heading.className = "eyebrow";
	heading.textContent = "MCP servers";
	dialog.setAttribute("aria-labelledby", heading.id);
	const body = doc.createElement("div");
	body.className = "mcp-dialog-body";
	const refusal = doc.createElement("p");
	refusal.className = "mcp-dialog-error";
	refusal.setAttribute("aria-live", "polite");
	const closeButton = doc.createElement("button");
	closeButton.type = "button";
	closeButton.className = "mcp-dialog-close";
	closeButton.textContent = "Close";
	closeButton.autofocus = true;

	// The pane keeps its own list and operations. Only the refusal surface is ours:
	// a thrown save failure lands here verbatim instead of in the settings pane.
	const paneCtx = {
		...ctx,
		// Some palette harnesses carry only state and command; the pane still mounts.
		subscribe: typeof ctx.subscribe === "function" ? ctx.subscribe.bind(ctx) : () => () => {},
		command: async (name, payload) => {
			try {
				return await ctx.command(name, payload);
			} catch (error) {
				if (name === "settings.save") refusal.textContent = reason(error);
				return undefined;
			}
		},
	};
	mountMcpPane(body, paneCtx);
	closeButton.addEventListener("click", () => {
		if (dialog.open) dialog.close();
	});
	dialog.append(heading, body, refusal, closeButton);
	host.appendChild(dialog);

	// Capture the palette before showModal(): the native close returns focus to
	// the element that held it, and the close listener repeats that in the stub DOM.
	let returnTo = null;
	dialog.addEventListener("close", () => {
		returnTo?.focus?.();
		returnTo = null;
		refusal.textContent = "";
	});

	function open() {
		returnTo = doc.activeElement ?? null;
		refusal.textContent = "";
		ctx.emit?.(); // the pane fills its rows from state on this same bus
		returnTo?.focus?.();
		if (typeof dialog.showModal === "function") dialog.showModal();
		else dialog.open = true;
	}
	function close() {
		if (dialog.open && typeof dialog.close === "function") dialog.close();
		else {
			dialog.open = false;
			dialog.fire?.("close");
		}
	}
	return {
		open,
		close,
		isOpen: () => Boolean(dialog.open),
		dialog,
		body,
		refusal,
	};
}
