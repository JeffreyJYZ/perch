/**
 * The browser-side capture: one function serialized into the page, plus the small scripts the
 * driver runs around it. Kept apart from the verdict so a 200-line file stays a unit.
 */
import { INTERACTIVE, ROWISH, STYLE_PROPS } from "./selectors.ts";

export type NodeState = { key: string; style: string[] };
export type Capture = {
	id: number;
	tag: string;
	cls: string;
	role: string;
	label: string;
	active: boolean;
	rowish: boolean;
	marker: boolean;
	card: string | null;
	own: string[];
	pseudo: string[];
	nodes: NodeState[];
};

const CONFIG = {
	selector: INTERACTIVE,
	rowish: ROWISH,
	props: STYLE_PROPS,
	ancestors: 3,
	descendants: 28,
	root: "",
} as const;

/** Runs in the page. Kept annotation-free so `toString()` is the script that executes. */
function capture(cfg: typeof CONFIG, only?: number) {
	const read = (node: Element) => {
		const cs = getComputedStyle(node);
		return cfg.props.map((prop) => cs.getPropertyValue(prop));
	};
	const alpha = (value: string) => {
		if (value === "transparent") return 0;
		const parts = value.match(/rgba?\(([^)]+)\)/);
		if (!parts) return 1;
		const bits = parts[1].split(",").map((bit) => bit.trim());
		return bits.length > 3 ? Number(bits[3]) : 1;
	};
	const readPseudo = (node: Element, which: string) => {
		const cs = getComputedStyle(node, which);
		return [cs.content, cs.backgroundColor, cs.borderBottomWidth, cs.borderBottomColor, cs.boxShadow].join("|");
	};
	const markerOf = (node: Element) => {
		const cs = getComputedStyle(node);
		const before = getComputedStyle(node, "::before");
		const after = getComputedStyle(node, "::after");
		const bar = [before, after].some(
			(pseudo) =>
				pseudo.content !== "none" &&
				(parseFloat(pseudo.borderBottomWidth) > 0 || alpha(pseudo.backgroundColor) > 0 || pseudo.boxShadow !== "none"),
		);
		return (
			bar ||
			parseFloat(cs.borderBottomWidth) > 0 ||
			cs.boxShadow !== "none" ||
			cs.textDecorationLine !== "none" ||
			alpha(cs.backgroundColor) > 0
		);
	};
	const context = (el: Element) => {
		const nodes: NodeState[] = [];
		const ancestors: Element[] = [];
		for (let at = el.parentElement, i = 0; at && i < cfg.ancestors; i++, at = at.parentElement) ancestors.unshift(at);
		for (const [i, node] of ancestors.entries()) nodes.push({ key: `a${i}`, style: read(node) });
		nodes.push({ key: "s", style: read(el) });
		for (const [i, node] of [...el.querySelectorAll("*")].slice(0, cfg.descendants).entries()) {
			nodes.push({ key: `d${i}`, style: read(node) });
		}
		return nodes;
	};
	const cardOf = (el: Element) => {
		for (let at = el.parentElement, i = 0; at && i < 6; i++, at = at.parentElement) {
			const cs = getComputedStyle(at);
			const widths = [cs.borderTopWidth, cs.borderRightWidth, cs.borderBottomWidth, cs.borderLeftWidth];
			const sides = widths.filter((width) => parseFloat(width) > 0).length;
			const painted = sides >= 3 && cs.borderStyle !== "none" && alpha(cs.borderTopColor) > 0;
			if (painted) return `${at.tagName.toLowerCase()}.${[...at.classList].join(".")}`;
		}
		return null;
	};
	if (typeof only === "number") {
		const el = document.querySelector(`[data-hover-audit="${only}"]`);
		if (!el) return null;
		return { own: read(el), pseudo: [readPseudo(el, "::before"), readPseudo(el, "::after")], nodes: context(el) };
	}
	const elements: Capture[] = [];
	const seen = new Set<Element>();
	let skipped = 0;
	document.querySelectorAll("[data-hover-audit]").forEach((el) => el.removeAttribute("data-hover-audit"));
	const scope = cfg.root ? document.querySelector(cfg.root) : document;
	if (!scope) return { theme: document.documentElement.dataset.theme || "", total: 0, skipped: 0, elements };
	for (const el of scope.querySelectorAll(cfg.selector)) {
		if (seen.has(el)) continue;
		seen.add(el);
		const rect = el.getBoundingClientRect();
		const cs = getComputedStyle(el);
		const hidden =
			el.closest("[hidden]") ||
			cs.display === "none" ||
			cs.visibility === "hidden" ||
			cs.clipPath !== "none" ||
			Number(cs.opacity) < 0.05 ||
			rect.width < 8 ||
			rect.height < 8;
		if (hidden || (el as HTMLButtonElement).disabled === true) {
			skipped++;
			continue;
		}
		const id = elements.length;
		el.setAttribute("data-hover-audit", String(id));
		elements.push({
			id,
			tag: el.tagName.toLowerCase(),
			cls: [...el.classList].join("."),
			role: el.getAttribute("role") || "",
			label: (el.getAttribute("aria-label") || el.textContent || "").trim().replace(/\s+/g, " ").slice(0, 48),
			active: el.matches('.is-active, [aria-selected="true"], [aria-current]:not([aria-current="false"])'),
			rowish: el.matches(cfg.rowish),
			marker: markerOf(el),
			card: cardOf(el),
			own: read(el),
			pseudo: [readPseudo(el, "::before"), readPseudo(el, "::after")],
			nodes: context(el),
		});
	}
	return { theme: document.documentElement.dataset.theme || "", total: seen.size, skipped, elements };
}

export const collectScript = (root = "") =>
	`(${capture.toString()})(${JSON.stringify({ ...CONFIG, root })})`;
export const readScript = (id: number) => `(${capture.toString()})(${JSON.stringify(CONFIG)}, ${id})`;

export const hoverPointScript = (id: number) => `(() => {
	const el = document.querySelector('[data-hover-audit="${id}"]');
	if (!el) return null;
	el.scrollIntoView({ block: "center", inline: "center" });
	const rect = el.getBoundingClientRect();
	return { x: Math.min(innerWidth - 2, Math.max(2, rect.x + rect.width / 2)), y: Math.min(innerHeight - 2, Math.max(2, rect.y + rect.height / 2)) };
})()`;

export const settleScript = `(async () => {
	const animations = document.getAnimations ? document.getAnimations() : [];
	await Promise.race([
		Promise.all(animations.map((animation) => animation.finished.catch(() => {}))),
		new Promise((resolve) => setTimeout(resolve, 400)),
	]);
	await new Promise((resolve) => requestAnimationFrame(() => resolve(true)));
	return true;
})()`;

export const themeScript = (theme: string) => `(() => {
	const before = getComputedStyle(document.body).backgroundColor;
	document.documentElement.dataset.theme = ${JSON.stringify(theme)};
	const after = getComputedStyle(document.body).backgroundColor;
	return { before, after, theme: document.documentElement.dataset.theme };
})()`;

/**
 * The transcript pins to its tail while `gap <= clientHeight`, so a short transcript snaps back
 * after `scrollIntoView` and the pointer lands on the wrong row. A 300px viewport makes the gap
 * larger than the view and unpins it for the pass; element styles are untouched.
 */
export const prepareScript = `(() => {
	const transcript = document.querySelector('.transcript');
	if (transcript) {
		transcript.style.maxHeight = '300px';
		transcript.style.height = '300px';
	}
	return true;
})()`;

export const restoreScript = `(() => {
	const transcript = document.querySelector('.transcript');
	if (transcript) {
		transcript.style.maxHeight = '';
		transcript.style.height = '';
	}
	return true;
})()`;
