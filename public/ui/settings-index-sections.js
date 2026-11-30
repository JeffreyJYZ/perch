// Section discovery for the settings index. Entries come from the mounted pane,
// never from a hard-coded list. Real roots are the form's direct children that
// are a <section>, carry `section-*`, or end in `-pane`; each root contributes
// its first heading plus any h3 subheading, in DOM order.

export const INDEX_ID = "settings-index";
const PREFIX = "section-";
const CONTROL = new Set(["select", "input", "button", "option"]);

export const kids = (node) => Array.from(node?.children || []);
const classes = (node) => String(node?.className || "").split(/\s+/).filter(Boolean);
export const idOf = (node) => node?.id || node?.getAttribute?.("id") || "";

function isHeading(node) {
	const tag = String(node?.tagName || "").toLowerCase();
	return (tag === "label" || /^h[1-6]$/.test(tag)) &&
		classes(node).some((name) => name === "label" || name === "field-label");
}

function isSectionRoot(node) {
	if (!node || idOf(node) === INDEX_ID) return false;
	return idOf(node).startsWith(PREFIX) ||
		String(node.tagName || "").toLowerCase() === "section" ||
		classes(node).some((name) => name.endsWith("-pane"));
}

/** First heading plus any h3 subheading, in the order the page paints them. */
function headingsOf(root) {
	const out = [];
	let first = false;
	const walk = (node) => {
		for (const kid of kids(node)) {
			const sub = String(kid.tagName || "").toLowerCase() === "h3";
			if (isHeading(kid) && (!first || sub)) {
				out.push(kid);
				first = true;
			}
			walk(kid);
		}
	};
	walk(root);
	return out;
}

/** Heading text without the control labels a wrapping <label> also contains. */
function labelOf(heading) {
	let text = String(heading.textContent || "");
	const walk = (node) => {
		for (const kid of kids(node)) {
			if (CONTROL.has(String(kid.tagName || "").toLowerCase())) {
				const controlText = String(kid.textContent || "");
				if (controlText) text = text.replace(controlText, "");
			} else walk(kid);
		}
	};
	walk(heading);
	return text.trim();
}

/** One entry per real section heading, in DOM order, with control-free labels. */
export function sectionsOf(form) {
	const out = [];
	for (const child of kids(form)) {
		if (!isSectionRoot(child)) continue;
		let head = true;
		for (const heading of headingsOf(child)) {
			const label = labelOf(heading);
			if (!label) continue;
			// A card's first row is reached by the card's own boundary, which is what
			// scroll-into-view aligns; a sub-heading is its own anchor at the band.
			out.push({ section: child, heading, label, target: head ? child : heading });
			head = false;
		}
	}
	return out;
}
