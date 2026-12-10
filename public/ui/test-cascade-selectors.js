// Selector evaluation for the test-only cascade probe: can one selector match an
// element, and how specific is it. Pure string work, no filesystem, no browser.
// A construct this file cannot decide throws, so a new rule fails the caller loudly.

const PSEUDO_ELEMENT = /:{1,2}(before|after|selection|backdrop|placeholder|placeholder-shown|modal|popover-open|-webkit-[\w-]+)/g;

/** Split a selector list on its top-level commas only; a comma inside :not() is not a boundary. */
export function splitSelectors(selector) {
	const out = [];
	let depth = 0;
	let start = 0;
	for (let i = 0; i < selector.length; i++) {
		if (selector[i] === "(") depth++;
		else if (selector[i] === ")") depth--;
		else if (selector[i] === "," && depth === 0) {
			out.push(selector.slice(start, i));
			start = i + 1;
		}
	}
	out.push(selector.slice(start));
	return out;
}

/** Pull `:name(...)` out of a compound with balanced parens; returns the inner text. */
function pullFunction(text, name) {
	const at = text.indexOf(`:${name}(`);
	if (at < 0) return null;
	let depth = 0;
	for (let i = at + name.length + 1; i < text.length; i++) {
		if (text[i] === "(") depth++;
		else if (text[i] === ")") {
			depth--;
			if (depth === 0) return { inner: text.slice(at + name.length + 2, i), text: text.slice(0, at) + text.slice(i + 1) };
		}
	}
	throw new Error(`unbalanced :${name}( in "${text}"`);
}

function nthHolds(expr, index) {
	if (index === undefined) return false;
	const at = index + 1;
	const arg = expr.trim().toLowerCase();
	if (arg === "odd") return at % 2 === 1;
	if (arg === "even") return at % 2 === 0;
	const step = /^([+-]?\d*)n(?:([+-]\d+))?$/.exec(arg);
	if (step) {
		const a = step[1] === "" || step[1] === "+" ? 1 : step[1] === "-" ? -1 : Number(step[1]);
		const b = step[2] ? Number(step[2]) : 0;
		if (a === 0) return at === b;
		return (at - b) / a >= 0 && (at - b) % a === 0;
	}
	return at === Number(arg);
}

function compoundApplies(part, node, state) {
	const hit = { miss: false };
	let rest = part;
	// Functional pseudos first: their inner selectors carry dots and commas that the
	// plain token passes below would otherwise eat.
	for (const name of ["not", "is", "where", "has"]) {
		for (let pulled = pullFunction(rest, name); pulled; pulled = pullFunction(rest, name)) {
			rest = pulled.text;
			const alts = splitSelectors(pulled.inner).map((alt) => alt.trim());
			if (name === "not") {
				if (alts.some((alt) => !compoundApplies(alt, node, state).miss)) hit.miss = true;
			} else if (name === "has") {
				if (node.children > 0) throw new Error("cannot probe :has() on a filled element");
				hit.miss = true;
			} else if (!alts.some((alt) => !compoundApplies(alt, node, state).miss)) hit.miss = true;
			if (hit.miss) return hit;
		}
	}
	const take = (re, onMatch) => {
		if (hit.miss) return; // every token in a compound is ANDed, so one miss settles it
		rest = rest.replace(re, (...args) => {
			onMatch(args);
			return "";
		});
	};
	take(/^([a-zA-Z][\w-]*|\*)/, (args) => {
		if (args[1] !== "*" && args[1].toLowerCase() !== node.tag) hit.miss = true;
	});
	take(/#([\w-]+)/, (args) => {
		if (args[1] !== node.id) hit.miss = true;
	});
	take(/\.([\w-]+)/g, (args) => {
		if (!node.classes.includes(args[1])) hit.miss = true;
	});
	take(/\[([\w-]+)(?:([~^$*|]?=)"?([^"\]\s]*)"?)?\]/g, (args) => {
		const have = node.attrs?.[args[1]];
		if (args[3] === undefined ? have === undefined : have !== args[3]) hit.miss = true;
	});
	take(PSEUDO_ELEMENT, () => {
		hit.miss = true;
	});
	take(/:root/g, () => {
		if (node.tag !== "html") hit.miss = true;
	});
	take(/:(first-child|last-child|only-child)/g, (args) => {
		const last = node.siblings === undefined ? -1 : node.siblings - 1;
		const ok = args[1] === "first-child" ? node.index === 0 : args[1] === "last-child" ? node.index === last : node.siblings === 1;
		if (!ok) hit.miss = true;
	});
	take(/:(first-of-type|last-of-type)/g, (args) => {
		if (node.index === undefined) throw new Error(`sibling position unknown for "${part}"`);
		const ok = args[1] === "first-of-type" ? node.ofTypeIndex === 0 : node.ofTypeIndex === node.ofTypeCount - 1;
		if (!ok) hit.miss = true;
	});
	take(/:nth-child\(([^)]*)\)/g, (args) => {
		if (!nthHolds(args[1], node.index)) hit.miss = true;
	});
	take(/:disabled/g, () => {
		if (!state.disabled) hit.miss = true;
	});
	take(/:hover/g, () => {
		if (!state.hover) hit.miss = true;
	});
	take(/:active/g, () => {
		if (!state.active) hit.miss = true;
	});
	take(/:focus(-visible|-within)?/g, () => {
		if (!state.focus) hit.miss = true;
	});
	take(/:empty/g, () => {
		if (node.children > 0) hit.miss = true;
	});
	if (rest.trim() && !hit.miss) throw new Error(`unreadable compound "${rest}" in "${part}"`);
	return hit;
}

/** Tokens of one complex selector: compounds, and `>`/`+`/`~` between them; depth-aware. */
function tokenize(selector) {
	const out = [];
	let depth = 0;
	let current = "";
	const flush = () => {
		if (current) out.push(current);
		current = "";
	};
	for (const char of selector) {
		if (char === "(") depth++;
		if (char === ")") depth--;
		if (depth === 0 && /[\s>+~]/.test(char)) {
			flush();
			if (char !== " " && char !== "\n" && char !== "\t") out.push(char);
		} else current += char;
	}
	flush();
	return out;
}

function complexApplies(selector, chain, state, index = chain.length - 1) {
	const tokens = tokenize(selector);
	const last = tokens.length - 1;
	if (last < 0 || tokens[last] === ">" || tokens[last] === "+" || tokens[last] === "~") throw new Error(`unreadable selector "${selector}"`);
	if (compoundApplies(tokens[last], chain[index], state).miss) return false;
	if (last === 0) return true;
	const combinator = tokens[last - 1];
	if (combinator === "+" || combinator === "~") throw new Error(`sibling combinator cannot be probed: "${selector}"`);
	// A token that is not a combinator makes this a descendant step with an implicit space.
	const head = tokens.slice(0, combinator === ">" ? last - 1 : last).join(" ");
	if (combinator === ">") return complexApplies(head, chain, state, index - 1);
	for (let i = index - 1; i >= 0; i--) if (complexApplies(head, chain, state, i)) return true;
	return false;
}

/** Whether one complex selector can match the last element of the chain in the given state. */
export function applies(selector, chain, state = {}) {
	return complexApplies(selector, chain, state);
}
