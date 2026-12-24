// Specificity for the test-only cascade probe, in the browser's own units: [ids, classes,
// elements]. Functional pseudo-classes contribute their argument: :not()/:has() the most
// specific of their list, :is() the most specific alternative, :where() nothing at all.

/** [ids, classes, elements] for one complex selector. */
export function specificity(selector) {
	let ids = 0;
	let classes = 0;
	let elements = 0;
	let text = selector;
	for (const match of text.matchAll(/:not\(([^)]*)\)|:has\(([^)]*)\)/g)) {
		for (const alt of (match[1] ?? match[2]).split(",")) {
			const [i, c, e] = specificity(alt.trim());
			ids += i;
			classes += c;
			elements += e;
		}
		text = text.replace(match[0], " ");
	}
	for (const match of text.matchAll(/:where\(([^)]*)\)/g)) text = text.replace(match[0], " ");
	for (const match of text.matchAll(/:is\(([^)]*)\)/g)) {
		let best = [0, 0, 0];
		for (const alt of match[1].split(",")) {
			const next = specificity(alt.trim());
			const better = next[0] > best[0] || (next[0] === best[0] && next[1] > best[1]) || (next[0] === best[0] && next[1] === best[1] && next[2] > best[2]);
			if (better) best = next;
		}
		ids += best[0];
		classes += best[1];
		elements += best[2];
		text = text.replace(match[0], " ");
	}
	for (const match of text.matchAll(/::[\w-]+|:(?:before|after|selection|backdrop|placeholder|placeholder-shown|modal|popover-open|-webkit-[\w-]+)/g)) {
		elements++;
		text = text.replace(match[0], " ");
	}
	for (const match of text.matchAll(/#([\w-]+)/g)) ids++;
	for (const match of text.matchAll(/\.[\w-]+|\[[^\]]+\]|:[\w-]+/g)) classes++;
	for (const match of text.matchAll(/(?:^|[\s>+~])([a-zA-Z][\w-]*)/g)) if (match[1] !== "*") elements++;
	return [ids, classes, elements];
}
