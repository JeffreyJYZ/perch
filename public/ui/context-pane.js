// SYSTEM and LAST REQUEST under the meter's token rows. One read per open, never a poll.
// Everything is written with textContent: no HTML path exists in this module.

let stylesLinked = false;
function linkStyles() {
	if (stylesLinked || !document.head) return;
	stylesLinked = true;
	const link = Object.assign(document.createElement("link"), {
		rel: "stylesheet", href: "/ui/context-pane.css",
	});
	document.head.appendChild(link);
}

export const LIMIT = 120;
export const emptyAnswer = () => ({ ok: true, system: [], messages: [] });

function el(doc, tag, cls, text) {
	const node = doc.createElement(tag);
	node.className = cls;
	node.textContent = text ?? "";
	return node;
}

/** Build the two sections once; redraw only their bodies. */
export function mount(host, ctx) {
	linkStyles();
	const doc = globalThis.document;
	const section = el(doc, "section", "context-pane");
	const systemHead = el(doc, "div", "meter-group", "System");
	const systemBody = el(doc, "div", "context-system");
	const messageHead = el(doc, "div", "meter-group", "Last request");
	const messageBody = el(doc, "div", "context-messages");
	const copyButton = el(doc, "button", "context-copy", "Copy JSON");
	copyButton.type = "button";
	copyButton.setAttribute("aria-label", "Copy the last request as JSON");
	const status = el(doc, "span", "context-status", "");
	status.setAttribute("role", "status");
	section.append(systemHead, systemBody, messageHead, messageBody, copyButton, status);
	host.appendChild(section);

	let answer = emptyAnswer();
	let token = 0;
	function draw(value) {
		answer = value && typeof value === "object" ? value : emptyAnswer();
		const system = Array.isArray(answer.system) ? answer.system : [];
		const messages = Array.isArray(answer.messages) ? answer.messages : [];
		systemBody.replaceChildren(
			...(system.length
				? system.map((line) => {
					const text = typeof line === "string" ? line : String(line ?? "");
					const row = el(doc, "div", "context-line", text);
					row.setAttribute("title", text);
					return row;
				})
				: [el(doc, "div", "context-empty", "No system lines. Open a session to see its context.")]),
		);
		messageBody.replaceChildren(
			...(messages.length
				? messages.map((message) => {
					const role = message && typeof message.role === "string" ? message.role : "";
					const full = message && typeof message.text === "string" ? message.text : "";
					const row = el(doc, "div", "context-message");
					row.append(el(doc, "span", "context-role", role), el(doc, "span", "context-text", full.slice(0, LIMIT)));
					row.setAttribute("title", full);
					return row;
				})
				: [el(doc, "div", "context-empty", "no messages")]),
		);
	}
	async function copy() {
		const text = JSON.stringify(answer);
		try {
			if (!globalThis.navigator?.clipboard?.writeText) throw new Error("clipboard unavailable");
			await globalThis.navigator.clipboard.writeText(text);
			status.textContent = "Copied";
		} catch {
			status.textContent = "Copy failed";
		}
	}
	copyButton.addEventListener("click", () => { void copy(); });

	async function load(id) {
		const mine = ++token;
		let value;
		try {
			value = await ctx.invoke("session.context", { id }, { quiet: true });
		} catch {
			value = undefined;
		}
		if (mine === token) draw(value);
	}
	draw(answer);
	return {
		section,
		systemBody,
		messageBody,
		copyButton,
		status,
		load,
		draw,
		get answer() { return answer; },
	};
}
