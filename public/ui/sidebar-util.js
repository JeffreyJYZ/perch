// Small shared DOM/format helpers for the session rail. Split out so sidebar.js
// stays under the 200-line cap after the pins lane adds its row wiring.

export function msg(e) {
	return e == null ? "request failed" : typeof e === "string" ? e : e.message || String(e);
}

export function badge(cls, text, label) {
	const el = Object.assign(document.createElement("span"), { className: cls, textContent: text });
	el.setAttribute("aria-label", label);
	return el;
}
