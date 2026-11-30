/**
 * The browser-side capture: one function serialized into the page, plus the small scripts the
 * driver runs around it. Kept apart from the verdict so a 200-line file stays a unit.
 */
import { INTERACTIVE, ROWISH, STYLE_PROPS, SUB_PROPS } from "./selectors.ts";

export type NodeState = { key: string; kind: "full" | "sub"; style: string[] };
export type Capture = {
	id: number;
	tag: string;
	cls: string;
	role: string;
	label: string;
	active: boolean;
	rowish: boolean;
	listRow: boolean;
	textEntry: boolean;
	nativeControl: boolean;
	appHover: boolean;
	interactive: boolean;
	hasActions: boolean;
	marker: boolean;
	card: string | null;
	own: string[];
	pseudo: string[];
	nodes: NodeState[];
};

const CONFIG = {
	selector: INTERACTIVE,
	rowish: ROWISH,
	list: '[role="list"], [role="listbox"], ul, ol, .pick-list, .session-list, .file-list',
	props: STYLE_PROPS,
	subProps: SUB_PROPS,
	ancestors: 3,
	descendants: 1000,
	root: "",
} as const;

/** Runs in the page. Kept annotation-free so `toString()` is the script that executes. */
function capture(cfg: typeof CONFIG, only?: number) {
	const read = (node: Element, props: readonly string[]) => {
		const cs = getComputedStyle(node);
		return props.map((prop) => cs.getPropertyValue(prop));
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
		for (const [i, node] of ancestors.entries()) nodes.push({ key: `a${i}`, kind: "full", style: read(node, cfg.props) });
		nodes.push({ key: "s", kind: "full", style: read(el, cfg.props) });
		for (const [i, node] of [...el.querySelectorAll("*")].slice(0, cfg.descendants).entries()) {
			nodes.push({ key: `d${i}`, kind: "sub", style: read(node, cfg.subProps) });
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
	// Every app stylesheet selector that names :hover, reduced to the compound the pointer must
	// enter. A native control with no match is painted by the platform, not by our CSS.
	const hoverCompounds = (() => {
		const out: string[] = [];
		const walk = (rules: CSSRuleList) => {
			for (const rule of rules) {
				const imported = (rule as CSSImportRule).styleSheet;
				if (imported) walk(imported.cssRules);
				const nested = (rule as CSSGroupingRule).cssRules;
				if (nested) walk(nested);
				const selector = (rule as CSSStyleRule).selectorText;
				if (!selector || !selector.includes(":hover")) continue;
				for (const part of selector.split(",")) {
					for (const compound of part.split(/[\s>+~]+/)) {
						if (compound.includes(":hover")) out.push(compound.replace(/:hover/g, ""));
					}
				}
			}
		};
		for (const sheet of document.styleSheets) {
			try {
				walk(sheet.cssRules);
			} catch {}
		}
		return out.filter(Boolean);
	})();
	const hasHoverRule = (el: Element) =>
		hoverCompounds.some((compound) => {
			try {
				return el.matches(compound);
			} catch {
				return false;
			}
		});
	if (typeof only === "number") {
		const el = document.querySelector(`[data-hover-audit="${only}"]`);
		if (!el) return null;
		return { own: read(el, cfg.props), pseudo: [readPseudo(el, "::before"), readPseudo(el, "::after")], nodes: context(el) };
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
		if (hidden || (el as HTMLButtonElement).disabled === true || el.closest('[aria-disabled="true"]')) {
			skipped++;
			continue;
		}
		const id = elements.length;
		const rowish = el.matches(cfg.rowish);
		const hasActions = !!el.querySelector(".tr-actions");
		const nativeControl = el.matches(
			'select, input[type="checkbox"], input[type="radio"], input[type="range"], input[type="color"], input[type="file"], input[type="date"], input[type="time"], input[type="month"], input[type="week"], input[type="datetime-local"]',
		);
		const passive = (el.matches(".tr-item") || el.matches(".transcript")) && !hasActions;
		el.setAttribute("data-hover-audit", String(id));
		elements.push({
			id,
			tag: el.tagName.toLowerCase(),
			cls: [...el.classList].join("."),
			role: el.getAttribute("role") || "",
			label: (el.getAttribute("aria-label") || el.textContent || "").trim().replace(/\s+/g, " ").slice(0, 48),
			active: el.matches('.is-active, [aria-selected="true"], [aria-current]:not([aria-current="false"])'),
			rowish,
			listRow: rowish && !!el.closest(cfg.list),
			textEntry:
				el.tagName === "TEXTAREA" ||
				(el.tagName === "INPUT" && /^(text|search|email|url|password|tel|number)$/.test((el as HTMLInputElement).type || "text")),
			nativeControl,
			appHover: hasHoverRule(el),
			interactive: !passive,
			hasActions,
			marker: markerOf(el),
			card: cardOf(el),
			own: read(el, cfg.props),
			pseudo: [readPseudo(el, "::before"), readPseudo(el, "::after")],
			nodes: context(el),
		});
	}
	return { theme: document.documentElement.dataset.theme || "", total: seen.size, skipped, elements };
}

export const collectScript = (root = "") =>
	`(${capture.toString()})(${JSON.stringify({ ...CONFIG, root })})`;
export const readScript = (id: number) => `(${capture.toString()})(${JSON.stringify(CONFIG)}, ${id})`;


