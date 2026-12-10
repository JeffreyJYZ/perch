// Sheet loading for the test-only cascade probe: every stylesheet the page loads, in
// cascade order, each @import spliced in where it sits, plus the rule walker and the
// border shorthand reader that keep the probe honest about whole-sheet values.
import { readFileSync } from "node:fs";

const PUBLIC = new URL("../", import.meta.url);

const readSheet = (path) => readFileSync(new URL(path.replace(/^\//, ""), PUBLIC), "utf8");
const stripComments = (css) => css.replace(/\/\*[\s\S]*?\*\//g, "");

function importsOf(css) {
	const out = [];
	for (const match of css.matchAll(/@import\s+(?:url\()?["']([^"']+)["']\)?\s*;/g)) out.push(match[1]);
	return out;
}

function resolve(base, href) {
	if (href.startsWith("/")) return href;
	const dir = base.slice(0, base.lastIndexOf("/"));
	while (href.startsWith("./")) href = href.slice(2);
	const out = [];
	for (const part of `${dir}/${href}`.split("/")) {
		if (part === "." || part === "") continue;
		if (part === "..") out.pop();
		else out.push(part);
	}
	return `/${out.join("/")}`;
}

/** Every stylesheet the page loads, in cascade order, each @import placed where it sits. */
export function sheetOrder() {
	const page = readSheet("/index.html");
	const links = [...page.matchAll(/<link[^>]+rel="stylesheet"[^>]+href="([^"]+)"/g)].map((m) => m[1]);
	const out = [];
	const seen = new Set();
	const take = (path) => {
		if (seen.has(path)) return;
		seen.add(path);
		const css = stripComments(readSheet(path));
		for (const href of importsOf(css)) take(resolve(path, href));
		out.push({ path, css });
	};
	for (const href of links) take(href);
	return out;
}

const STYLE_WORDS = new Set(["solid", "dashed", "dotted", "double", "none", "hidden", "groove", "ridge", "inset", "outset"]);

/** A `border` shorthand's parts; the colour is its last token. */
export function borderParts(value) {
	if (/^0$/.test(value.trim())) return { style: "none", width: "0", color: "currentcolor" };
	const tokens = value.split(/\s+/).filter(Boolean);
	const style = tokens.find((token) => STYLE_WORDS.has(token));
	if (!style) throw new Error(`unreadable border shorthand: ${value}`);
	const rest = tokens.filter((token) => token !== style);
	return { style, width: rest.length > 1 ? rest[0] : "medium", color: rest[rest.length - 1] ?? "currentcolor" };
}

function declarations(block) {
	const out = [];
	for (const chunk of block.split(";")) {
		const at = chunk.indexOf(":");
		if (at < 0) continue;
		const prop = chunk.slice(0, at).trim();
		const raw = chunk.slice(at + 1).trim();
		if (!prop || !raw) continue;
		out.push({ prop, value: raw.replace(/\s*!important$/, ""), important: /!important$/.test(raw) });
	}
	return out;
}

/** Rules at any depth; a rule inside @media/@supports/@layer keeps that prelude as its gate. */
export function walkRules(css, path, gate, out) {
	let depth = 0;
	let start = 0;
	let selector = "";
	for (let i = 0; i < css.length; i++) {
		if (css[i] === "{") {
			if (depth === 0) {
				selector = css.slice(start, i).trim();
				start = i + 1;
			}
			depth++;
		} else if (css[i] === "}") {
			depth--;
			if (depth === 0) {
				const block = css.slice(start, i);
				if (selector.startsWith("@")) {
					if (/^@(media|supports|layer|container)\b/i.test(selector)) walkRules(block, path, gate ?? selector, out);
				} else if (selector) {
					out.push({ selector, decls: declarations(block), gate });
				}
				start = i + 1;
			}
		}
	}
	return out;
}
