// Dev-only geometry collector. One flat record per visible element; the parked
// `geometry.dump` action is the only caller. No styling, no mutation, no input.
// The computed-style keys are the ones the audit rules actually measure.
const STYLE_KEYS = [
	"fontSize",
	"lineHeight",
	"color",
	"backgroundColor",
	"padding",
	"margin",
	"gap",
	"borderRadius",
	"overflow",
	"overflowX",
	"overflowY",
	"whiteSpace",
	"textOverflow",
	"textDecorationLine",
	"clip",
	"clipPath",
	"backgroundImage",
	"backdropFilter",
	"webkitBackdropFilter",
	"visibility",
	"opacity",
	"position",
	"fontWeight",
	"display",
	"height",
	// The separator rule counts painted horizontal hairlines, so each side's
	// border width and style are read, not just the shorthand.
	"borderTopWidth",
	"borderTopStyle",
	"borderBottomWidth",
	"borderBottomStyle",
];

const round = (value) => Math.round(value * 100) / 100;

/** Authored margin declarations from same-origin CSS; computed px alone cannot tell `auto` from a token. */
function authoredMargin(element) {
	let text = "";
	const walk = (rules) => {
		for (const rule of rules ?? []) {
			if (rule.cssRules) walk(rule.cssRules);
			if (rule.selectorText && rule.style?.margin !== undefined) {
				if (typeof element.matches === "function" && element.matches(rule.selectorText))
					text += ` ${rule.style.margin} ${rule.style.marginLeft ?? ""} ${rule.style.marginRight ?? ""}`;
			}
		}
	};
	for (const sheet of globalThis.document?.styleSheets ?? []) {
		try {
			walk(sheet.cssRules);
		} catch {
			// A cross-origin sheet has no readable rules; absence is not a declaration.
		}
	}
	return text.trim();
}

/** Text owned by this element, not text inherited from descendants. */
function ownText(element) {
	let text = "";
	for (const node of element.childNodes ?? []) {
		if (node.nodeType === 3) text += node.nodeValue ?? "";
	}
	return text.trim().replace(/\s+/g, " ").slice(0, 60);
}

/**
 * Walk the visible DOM in document order. Each record carries its own index and
 * the index of its nearest recorded ancestor, so the audit can resolve a text
 * colour against its nearest opaque background without a second DOM pass.
 */
export function collectGeometry(root = globalThis.document) {
	if (!root || typeof root.querySelectorAll !== "function") return [];
	const collected = [];
	const byElement = new Map();
	for (const element of root.querySelectorAll("*")) {
		const rect = element.getBoundingClientRect?.();
		const style = globalThis.getComputedStyle?.(element);
		if (!rect || !style || rect.width <= 0 || rect.height <= 0) continue;
		if (style.visibility === "hidden" || style.display === "none" || style.opacity === "0")
			continue;
		const row = {
			i: collected.length,
			parent: -1,
			tag: String(element.tagName ?? "").toLowerCase(),
			id: typeof element.id === "string" ? element.id : "",
			classes:
				typeof element.className === "string"
					? element.className.trim().split(/\s+/).filter(Boolean)
					: [],
			role: element.getAttribute?.("role") ?? "",
			href: element.getAttribute?.("href") ?? "",
			align: element.getAttribute?.("data-align") ?? "",
			hidden: element.hasAttribute?.("hidden") === true,
			ariaHidden: element.getAttribute?.("aria-hidden") ?? "",
			tabindex: element.getAttribute?.("tabindex") ?? "",
			disabled: element.disabled === true || element.hasAttribute?.("disabled") === true,
			authoredMargin: authoredMargin(element),
			text: ownText(element),
			rect: {
				x: round(rect.x),
				y: round(rect.y),
				w: round(rect.width),
				h: round(rect.height),
				right: round(rect.right),
				bottom: round(rect.bottom),
			},
			scroll: {
				w: element.scrollWidth ?? 0,
				h: element.scrollHeight ?? 0,
				cw: element.clientWidth ?? 0,
				ch: element.clientHeight ?? 0,
			},
			style: {},
		};
		for (const key of STYLE_KEYS) row.style[key] = style[key] ?? "";
		collected.push({ element, row });
		byElement.set(element, row.i);
	}
	for (const { element, row } of collected) {
		let ancestor = element.parentElement;
		while (ancestor && !byElement.has(ancestor)) ancestor = ancestor.parentElement;
		if (ancestor) row.parent = byElement.get(ancestor);
	}
	return collected.map(({ row }) => row);
}
