// Seven-day digest dialog. Each row is a labelled total from `stats.daily`, read once
// per open. A field the journal never stored has no row at all, so a missing price
// never becomes a printed $0.00. Home works: the command needs no active session.
import { dialogHead, ensureDialogChrome } from "./dialog-chrome.js";
import { compact, formatCost } from "./usage-format.js";
import { quietRunLabel } from "./digest-range.js";

const STYLE_ID = "digest-dialog-styles";
export const DIALOG_ID = "digest-dialog";
export const ZERO_WEEK_DAYS = 7;
export const INACTIVE_LINE = "No activity";
const QUIET_RUN_MIN = 3;

const FIELDS = [
	["sessions", "sessions"],
	["userTurns", "user turns"],
	["assistantTurns", "assistant turns"],
	["tokensIn", "tokens in", compact],
	["tokensOut", "tokens out", compact],
	["cost", "cost", formatCost],
];

function ensureStyles(doc) {
	if (!doc?.head || !doc.createElement || doc.getElementById?.(STYLE_ID)) return;
	const link = doc.createElement("link");
	link.id = STYLE_ID;
	link.rel = "stylesheet";
	link.href = "/ui/digest-dialog.css";
	doc.head.appendChild(link);
}

function part(doc, tag, cls) {
	const node = doc.createElement(tag);
	node.className = cls;
	return node;
}

const number = (value) =>
	typeof value === "number" && Number.isFinite(value) && value >= 0 ? String(value) : undefined;

/** The field list is data: a day without `cost` draws no cost row. */
export function drawDays(doc, body, days) {
	body.replaceChildren();
	const list = (Array.isArray(days) ? days : []).filter((day) => day && typeof day === "object");
	const isZero = (day) =>
		FIELDS.every(([key]) => {
			const shown = number(day[key]);
			return shown === undefined || Number(shown) === 0;
		});
	const titled = (day) => {
		const group = part(doc, "section", "digest-day");
		const title = part(doc, "h3", "digest-day-title");
		title.textContent = typeof day.date === "string" ? day.date : "";
		return { group, title };
	};
	const quietDay = (day) => {
		const { group, title } = titled(day);
		const line = part(doc, "p", "digest-empty");
		// A single quiet day's line stands alone as a complete statement. The run
		// label below reuses INACTIVE_LINE as a prefix before its dates, no period.
		line.textContent = INACTIVE_LINE + ".";
		group.append(title, line);
		body.appendChild(group);
	};
	const activeDay = (day) => {
		const { group, title } = titled(day);
		const rows = [];
		for (const [key, label, format] of FIELDS) {
			const shown = number(day[key]);
			if (shown === undefined) continue; // absent means the journal never stored it
			const row = part(doc, "div", "digest-row");
			const name = part(doc, "span", "digest-label");
			name.textContent = label;
			const value = part(doc, "span", "digest-value");
			value.textContent = format ? format(Number(shown)) : shown;
			row.append(name, value);
			rows.push(row);
		}
		group.append(title, ...rows);
		body.appendChild(group);
	};
	let quiet = [];
	const flush = () => {
		if (quiet.length >= QUIET_RUN_MIN) {
			const line = part(doc, "p", "digest-empty");
			line.textContent = quietRunLabel(quiet.map((day) => day.date), INACTIVE_LINE);
			body.appendChild(line);
		} else {
			for (const day of quiet) quietDay(day);
		}
		quiet = [];
	};
	for (const day of list) {
		if (isZero(day)) {
			quiet.push(day);
			continue;
		}
		flush();
		activeDay(day);
	}
	flush();
}

export function mountDigest(ctx) {
	const doc = globalThis.document;
	ensureStyles(doc);
	ensureDialogChrome(doc);
	const dialog = part(doc, "dialog", "digest-dialog");
	dialog.id = DIALOG_ID;
	const { head, close: closeButton } = dialogHead(
		doc,
		"Daily digest",
		`${DIALOG_ID}-title`,
		() => close(),
	);
	dialog.setAttribute("aria-labelledby", `${DIALOG_ID}-title`);

	const body = part(doc, "div", "p-dialog-body");
	body.classList.add("digest-dialog-body");
	const error = part(doc, "p", "digest-dialog-error");
	error.setAttribute("aria-live", "polite");
	body.append(error);
	const moreDays = part(doc, "button", "digest-more");
	moreDays.type = "button";
	moreDays.hidden = true;
	dialog.append(head, body, moreDays);

	/** Hide trailing groups that would be cut, and offer them behind one action. */
	function fit() {
		const groups = [...(body.querySelectorAll?.(".digest-day") ?? [])];
		for (const group of groups) group.hidden = false;
		moreDays.hidden = true;
		body.style.overflow = "hidden";
		if (!body.clientHeight) return; // the test DOM has no layout
		let hidden = 0;
		for (let at = groups.length - 1; at >= 0; at -= 1) {
			if (body.scrollHeight <= body.clientHeight + 1) break;
			groups[at].hidden = true;
			hidden += 1;
		}
		if (!hidden) return;
		moreDays.textContent = `Show ${hidden} earlier ${hidden === 1 ? "day" : "days"}`;
		moreDays.hidden = false;
	}
	function expand() {
		for (const group of body.querySelectorAll?.(".digest-day") ?? []) group.hidden = false;
		body.style.overflow = "";
		body.style.maxHeight = "none";
		moreDays.hidden = true;
	}
	moreDays.addEventListener("click", expand);

	let token = 0;
	const isOpen = () => Boolean(dialog.open);
	function close() {
		if (!isOpen()) return;
		if (typeof dialog.close === "function") dialog.close();
		else {
			dialog.open = false;
			dialog.fire?.("close");
		}
	}
	function load() {
		const mine = token;
		Promise.resolve(
			ctx.invoke("stats.daily", {}, {
				quiet: true,
				onFailure: (sentence) => {
					if (isOpen() && token === mine) error.textContent = String(sentence);
				},
			}),
		).then((answer) => {
			if (!(isOpen() && token === mine && answer)) return;
			const days = Array.isArray(answer.days) ? [...answer.days].reverse() : [];
			drawDays(doc, body, days); // newest first, so a truncated tail is the older half
			fit();
		});
	}
	function open() {
		if (isOpen()) return;
		token += 1;
		error.textContent = "";
		body.style.overflow = "";
		body.style.maxHeight = "";
		body.replaceChildren(error);
		if (typeof dialog.showModal === "function") dialog.showModal();
		else dialog.open = true;
		closeButton.focus({ preventScroll: true }); // its only control, not the heading
		dialog.scrollTop = 0;
		load();
	}
	dialog.addEventListener("close", () => {
		token += 1;
		error.textContent = "";
	});
	return { open, close, dialog, body, error, isOpen };
}
