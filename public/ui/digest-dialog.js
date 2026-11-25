// Seven-day digest dialog. Each row is a labelled total from `stats.daily`, read once
// per open. A field the journal never stored has no row at all, so a missing price
// never becomes a printed $0.00. Home works: the command needs no active session.

const STYLE_ID = "digest-dialog-styles";
export const DIALOG_ID = "digest-dialog";
export const ZERO_WEEK_DAYS = 7;
export const ZERO_WEEK_SUMMARY = "No sessions in the last 7 days. Start a session to see it here.";

const FIELDS = [
	["sessions", "sessions"],
	["userTurns", "user turns"],
	["assistantTurns", "assistant turns"],
	["tokensIn", "tokens in"],
	["tokensOut", "tokens out"],
	["cost", "cost"],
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
	// A whole zero week says one thing; seven empty blocks say nothing.
	const isZero = (day) =>
		FIELDS.every(([key]) => {
			const shown = number(day[key]);
			return shown === undefined || Number(shown) === 0;
		});
	if (list.length === ZERO_WEEK_DAYS && list.every(isZero)) {
		const summary = part(doc, "p", "digest-empty");
		summary.textContent = ZERO_WEEK_SUMMARY;
		body.appendChild(summary);
		return;
	}
	for (const day of list) {
		const group = part(doc, "section", "digest-day");
		const title = part(doc, "h3", "digest-day-title");
		title.textContent = typeof day.date === "string" ? day.date : "";
		group.appendChild(title);
		for (const [key, label] of FIELDS) {
			const shown = number(day[key]);
			if (shown === undefined) continue; // absent means the journal never stored it
			const row = part(doc, "div", "digest-row");
			const name = part(doc, "span", "digest-label");
			name.textContent = label;
			const value = part(doc, "span", "digest-value");
			value.textContent = shown;
			row.append(name, value);
			group.appendChild(row);
		}
		body.appendChild(group);
	}
}

export function mountDigest(ctx) {
	const doc = globalThis.document;
	ensureStyles(doc);
	const dialog = part(doc, "dialog", "digest-dialog");
	dialog.id = DIALOG_ID;
	dialog.setAttribute("aria-labelledby", `${DIALOG_ID}-title`);

	const head = part(doc, "div", "digest-dialog-head");
	const heading = part(doc, "h2", "eyebrow");
	heading.id = `${DIALOG_ID}-title`;
	heading.textContent = "Daily digest";
	const closeButton = part(doc, "button", "digest-dialog-close");
	closeButton.type = "button";
	closeButton.textContent = "Close";
	head.append(heading, closeButton);

	const body = part(doc, "div", "digest-dialog-body");
	const error = part(doc, "p", "digest-dialog-error");
	error.setAttribute("aria-live", "polite");
	dialog.append(head, body, error);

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
			if (isOpen() && token === mine && answer) drawDays(doc, body, answer.days);
		});
	}
	function open() {
		if (isOpen()) return;
		token += 1;
		error.textContent = "";
		body.replaceChildren();
		if (typeof dialog.showModal === "function") dialog.showModal();
		else dialog.open = true;
		closeButton.focus({ preventScroll: true }); // its only control, not the heading
		dialog.scrollTop = 0;
		load();
	}
	closeButton.addEventListener("click", close);
	dialog.addEventListener("close", () => {
		token += 1;
		error.textContent = "";
	});
	return { open, close, dialog, body, error, isOpen };
}
