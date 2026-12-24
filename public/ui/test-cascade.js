// Test-only cascade probe: answers "what does the browser compute for this element",
// without a browser. Sheets come from test-cascade-sheets.js, matching from
// test-cascade-selectors.js and specificity from test-cascade-specificity.js; this file
// resolves one property for one element chain taken from the real mounted DOM. A
// media-gated rule that would change the answer throws, so the probe never pretends
// this viewport is the only one.
import { borderParts, sheetOrder, walkRules } from "./test-cascade-sheets.js";
import { applies, splitSelectors } from "./test-cascade-selectors.js";
import { specificity } from "./test-cascade-specificity.js";

export { applies, sheetOrder, specificity };

function beats(a, b) {
	if (a.important !== b.important) return a.important;
	for (let i = 0; i < 3; i++) if (a.spec[i] !== b.spec[i]) return a.spec[i] > b.spec[i];
	return a.order >= b.order;
}

/** The declaration that wins one property for the chain's last element. */
export function winner(property, chain, state = {}, sheets = sheetOrder()) {
	let order = 0;
	let best;
	let gated;
	for (const sheet of sheets) {
		for (const rule of walkRules(sheet.css, sheet.path, null, [])) {
			order++;
			for (const part of splitSelectors(rule.selector)) {
				const selector = part.trim();
				if (!selector || !applies(selector, chain, state)) continue;
				for (const decl of rule.decls) {
					let value;
					if (decl.prop === property) value = decl.value;
					else if (decl.prop === "border" && property.startsWith("border-")) {
						const parts = borderParts(decl.value);
						if (property === "border-style") value = parts.style;
						if (property === "border-color") value = parts.color;
						if (property === "border-width") value = parts.width;
					}
					if (value === undefined) continue;
					const candidate = { value, selector, spec: specificity(selector), order, important: decl.important };
					if (rule.gate) {
						if (!gated || beats(candidate, gated)) gated = candidate;
					} else if (!best || beats(candidate, best)) best = candidate;
				}
			}
		}
	}
	// A media/supports/layer rule cannot be decided by a probe; if it would change the
	// answer, say so rather than pretend this viewport is the only one.
	if (gated && (!best || beats(gated, best))) throw new Error(`${property} is gated by ${gated.gate} in "${gated.selector}"`);
	if (!best) throw new Error(`no declaration for ${property}`);
	return best;
}

/** An element chain descriptor from a test-dom node up to its root, root first. */
export function chainOf(node) {
	const chain = [];
	for (let at = node; at; at = at.parent) {
		const attrs = { ...at.attributes };
		if (at.type) attrs.type = at.type;
		const kin = at.parent ? at.parent.children : [at];
		const sameTag = kin.filter((kid) => kid.tagName === at.tagName);
		chain.unshift({
			tag: String(at.tagName || "").toLowerCase(),
			id: at.id || "",
			classes: String(at.className || "").split(/\s+/).filter(Boolean),
			attrs,
			children: (at.children || []).length,
			index: kin.indexOf(at),
			siblings: kin.length,
			ofTypeIndex: sameTag.indexOf(at),
			ofTypeCount: sameTag.length,
		});
	}
	return chain;
}
