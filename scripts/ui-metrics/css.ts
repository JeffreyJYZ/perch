/** CSS reading for the headless metrics pass: token tables and exact rules. */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

export const ROOT = resolve(import.meta.dir, "../..");
export const read = (rel: string): string => readFileSync(resolve(ROOT, rel), "utf8");

export type Block = { selector: string; body: string };

export function blocks(css: string): Block[] {
	const clean = css.replace(/\/\*[\s\S]*?\*\//g, "").replace(/@import[^;]+;/g, "");
	return [...clean.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({
		selector: m[1].trim().replace(/\s+/g, " "),
		body: m[2].trim(),
	}));
}

export function decls(body: string): Record<string, string> {
	const out: Record<string, string> = {};
	for (const part of body.split(";")) {
		const at = part.indexOf(":");
		if (at < 0) continue;
		out[part.slice(0, at).trim()] = part.slice(at + 1).trim();
	}
	return out;
}

export function rule(css: string, selector: string): Record<string, string> {
	const wanted = selector.replace(/\s+/g, " ");
	const hit = blocks(css).find((block) => block.selector === wanted);
	if (!hit) throw new Error(`missing rule: ${wanted}`);
	return decls(hit.body);
}

/** Merge :root then the light override. Imports are passed as extra sources. */
export function tokens(...sources: string[]): { dark: Map<string, string>; light: Map<string, string> } {
	const dark = new Map<string, string>();
	const light = new Map<string, string>();
	for (const css of sources) {
		for (const block of blocks(css)) {
			const target = block.selector === ":root" ? dark : block.selector === '[data-theme="light"]' ? light : null;
			if (!target) continue;
			for (const [name, value] of Object.entries(decls(block.body))) {
				if (name.startsWith("--")) target.set(name, value);
			}
		}
	}
	return { dark, light: new Map([...dark, ...light]) };
}

export function resolveVars(value: string, map: Map<string, string>, depth = 0): string {
	if (depth > 16) throw new Error(`cyclic token: ${value}`);
	return value.trim().replace(/var\(\s*(--[\w-]+)\s*(?:,\s*([^)]*))?\)/g, (_, name: string, fallback?: string) =>
		resolveVars(map.get(name) ?? fallback ?? "", map, depth + 1),
	);
}

/** Arithmetic over px/unitless values from this repo's CSS. No eval, no browser. */
export function number(expr: string, map: Map<string, string>): number {
	let src = resolveVars(expr.trim().startsWith("--") ? `var(${expr.trim()})` : expr, map).trim();
	if (src.startsWith("calc(") && src.endsWith(")")) src = src.slice(5, -1);
	let pos = 0;
	const space = () => {
		while (/\s/.test(src[pos] ?? "")) pos += 1;
	};
	function primary(): number {
		space();
		if (src[pos] === "(") {
			pos += 1;
			const value = sum();
			space();
			if (src[pos] !== ")") throw new Error(`unclosed ( in ${expr}`);
			pos += 1;
			return value;
		}
		const hit = /^-?(?:\d+\.?\d*|\.\d+)(px|em|rem|%)?/.exec(src.slice(pos));
		if (!hit) throw new Error(`not a length: ${expr}`);
		pos += hit[0].length;
		if (hit[1] && hit[1] !== "px") throw new Error(`unsupported unit ${hit[1]} in ${expr}`);
		return Number.parseFloat(hit[0]);
	}
	function product(): number {
		let value = primary();
		space();
		while (src[pos] === "*" || src[pos] === "/") {
			const op = src[pos];
			pos += 1;
			const next = primary();
			value = op === "*" ? value * next : value / next;
			space();
		}
		return value;
	}
	function sum(): number {
		let value = product();
		space();
		while (src[pos] === "+" || src[pos] === "-") {
			const op = src[pos];
			pos += 1;
			value = op === "+" ? value + product() : value - product();
			space();
		}
		return value;
	}
	const value = sum();
	space();
	if (pos !== src.length) throw new Error(`trailing CSS in ${expr}: ${src.slice(pos)}`);
	return value;
}

/** First/last term of a shorthand such as `0 var(--p-space-3)`. */
export const first = (value: string): string => value.trim().split(/\s+/)[0] ?? "";
export const last = (value: string): string => value.trim().split(/\s+/).at(-1) ?? "";

/** `font: <size>/<line> <family>` -> the line-height term. */
export function fontLine(value: string): string {
	return /\/([^\s]+)/.exec(value)?.[1] ?? "";
}
