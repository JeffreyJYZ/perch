// The summary line never changes: it is the View usage control. One click opens
// the native usage dialog, which reads `session.stats` once per open, never per
// render. The rate-limit tray is a sibling mounted here and never depends on a
// usage event being present.

import { keysInclude } from "./state-keys.js";
import { mount as mountLimitTray } from "./limit-tray.js";
import { usageLine } from "./usage-format.js";
import { DIALOG_ID, mountUsage } from "./usage-dialog.js";

let stylesLinked = false;
function linkStyles() {
	if (stylesLinked || !document.head) return;
	stylesLinked = true;
	const link = Object.assign(document.createElement("link"), {
		rel: "stylesheet", href: "/ui/meter.css",
	});
	document.head.appendChild(link);
}
/** The exact line the meter draws, shared with the inspector. */
export const format = usageLine;
export function mount(root, ctx) {
	linkStyles();
	const tray = mountLimitTray(root, ctx);
	const state = ctx.state;
	if (state) {
		const applyEvents = state.applyEvents;
		if (typeof applyEvents === "function") {
			state.applyEvents = (events) => {
				for (const event of events ?? []) if (event?.type === "limit") tray.update(event);
				return applyEvents(events);
			};
		}
		const apply = state.apply;
		if (typeof apply === "function") {
			state.apply = (event) => {
				if (event?.type === "limit") tray.update(event);
				return apply(event);
			};
		}
	}
	const usage = mountUsage(ctx);
	// The dialog is a top-layer element, not a row in the status line: it lives on
	// the body from mount so the button's aria-controls always resolves.
	const mountPoint = document.body ?? root;
	mountPoint.appendChild?.(usage.dialog);

	const host = document.createElement("span");
	host.className = "meter-host";
	const el = document.createElement("button");
	el.type = "button";
	el.className = "cost-meter";
	el.setAttribute("aria-label", "View usage");
	el.setAttribute("aria-haspopup", "dialog");
	el.setAttribute("aria-expanded", "false");
	el.setAttribute("aria-controls", DIALOG_ID);
	host.append(el);

	let attached = false;
	function attach() {
		if (attached) return;
		root.appendChild(host);
		attached = true;
	}
	function open() {
		el.setAttribute("aria-expanded", "true");
		usage.open();
	}
	function close() {
		el.setAttribute("aria-expanded", "false");
		usage.close();
	}
	el.addEventListener("click", () => (usage.isOpen() ? close() : open()));
	// Native dismissal (Esc, a form method, a backdrop handler) closes the dialog
	// itself; the control and the focus-return live in the dialog's close event.
	usage.dialog.addEventListener("close", () => {
		el.setAttribute("aria-expanded", "false");
	});

	function render() {
		const text = format(ctx.state?.get("usage"));
		if (!text) {
			close();
			if (attached) host.remove();
			attached = false;
			el.textContent = "";
			return;
		}
		el.textContent = text;
		attach();
	}
	ctx.subscribe((keys) => {
		if (keysInclude(keys, "usage") || keysInclude(keys, "activeId")) render();
	});
	render();
	return { render, format, open, close };
}
