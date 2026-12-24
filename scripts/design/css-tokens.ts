/**
 * Shared parsing for the token-drift proofs. The drift report (`docs/design/
 * token-drift.md`) counts declarations, so this reads the same unit: one
 * `font-size` or `font` declaration, recording only the numeric px that sets the
 * size. In a `font` shorthand the size always precedes `/line-height`, and no
 * shipped declaration carries a second px there, so the first px is the size.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

export type Decl = { sheet: string; prop: "font" | "font-size"; value: string };

const SIZE_PROPS = /^\s*(font-size|font)\s*:\s*(.+?)\s*$/s;

/** Every shipped sheet that paints, excluding the two token sheets. */
export function shippedSheets(root: string): string[] {
	const dir = join(root, "public/ui");
	return readdirSync(dir)
		.filter((name) => name.endsWith(".css") && !/^tokens(?:-extra|-offscale)?\.css$/.test(name))
		.sort();
}

/** Rules in one sheet, as selector + body, for declaration-level reads. */
function rules(text: string): { selector: string; body: string }[] {
	const out: { selector: string; body: string }[] = [];
	for (const match of text.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
		out.push({ selector: String(match[1]).replace(/\s+/g, " ").trim(), body: match[2] ?? "" });
	}
	return out;
}

/** The `font`/`font-size` declarations of one sheet, values collapsed to one line. */
export function declsOf(sheet: string, text: string): Decl[] {
	const out: Decl[] = [];
	for (const rule of rules(text)) {
		for (const part of rule.body.split(";")) {
			const match = part.match(SIZE_PROPS);
			if (!match) continue;
			out.push({ sheet, prop: match[1] as Decl["prop"], value: match[2]!.replace(/\s+/g, " ") });
		}
	}
	return out;
}

/** Every font declaration across the shipped sheets, plus the two root sheets. */
export function allDecls(root: string): Decl[] {
	const ui = shippedSheets(root).flatMap((sheet) =>
		declsOf(sheet, readFileSync(join(root, "public/ui", sheet), "utf8")),
	);
	const rootSheets = ["style.css", "style-layout.css"].flatMap((sheet) => {
		try {
			return declsOf(sheet, readFileSync(join(root, "public", sheet), "utf8"));
		} catch {
			return [];
		}
	});
	return [...ui, ...rootSheets];
}

/** Token name to its resolved px number, for every px-valued custom property. */
export function pxTokens(text: string): Map<string, number> {
	const map = new Map<string, number>();
	for (const match of text.matchAll(/(--p-[a-z0-9-]+)\s*:\s*([0-9]+(?:\.[0-9]+)?)px\s*;/g)) {
		map.set(match[1]!, Number(match[2]));
	}
	return map;
}

/** The numeric px size a declaration sets, or null when it is tokenised/unitless. */
export function literalSize(value: string): number | null {
	if (value.includes("var(--p-type-")) return null;
	const match = value.match(/([0-9]+(?:\.[0-9]+)?)px/);
	return match ? Number(match[1]) : null;
}

/** Count declarations by the literal px size they set. */
export function countSizes(decls: Decl[]): Map<string, number> {
	const counts = new Map<string, number>();
	for (const decl of decls) {
		const size = literalSize(decl.value);
		if (size === null) continue;
		const key = String(size);
		counts.set(key, (counts.get(key) ?? 0) + 1);
	}
	return counts;
}

/** Count px value hits inside spacing declarations (padding/margin/gap families). */
export function countSpacingHits(root: string): Map<string, number> {
	const counts = new Map<string, number>();
	const props =
		/^\s*(padding|margin|gap|row-gap|column-gap|padding-(?:top|right|bottom|left)|margin-(?:top|right|bottom|left))\s*:\s*(.+?)\s*$/s;
	for (const sheet of shippedSheets(root)) {
		const text = readFileSync(join(root, "public/ui", sheet), "utf8");
		for (const rule of rules(text)) {
			for (const part of rule.body.split(";")) {
				const match = part.match(props);
				if (!match) continue;
				for (const px of match[2]!.matchAll(/([0-9]+(?:\.[0-9]+)?)px/g)) {
					const key = px[1]!;
					counts.set(key, (counts.get(key) ?? 0) + 1);
				}
			}
		}
	}
	return counts;
}

/** Count px value hits inside gap declarations only, across shipped and root sheets. */
export function countGapHits(root: string): Map<string, number> {
	const counts = new Map<string, number>();
	const props = /^\s*(row-gap|column-gap|gap)\s*:\s*(.+?)\s*$/s;
	const sheets = [
		...shippedSheets(root).map((sheet) => join(root, "public/ui", sheet)),
		join(root, "public/style.css"),
		join(root, "public/style-layout.css"),
	];
	for (const path of sheets) {
		let text: string;
		try {
			text = readFileSync(path, "utf8");
		} catch {
			continue;
		}
		for (const rule of rules(text)) {
			for (const part of rule.body.split(";")) {
				const match = part.match(props);
				if (!match) continue;
				for (const px of match[2]!.matchAll(/([0-9]+(?:\.[0-9]+)?)px/g)) {
					const key = px[1]!;
					counts.set(key, (counts.get(key) ?? 0) + 1);
				}
			}
		}
	}
	return counts;
}

/** Sorted `value: count` pairs, so a failure prints a readable table. */
export function table(counts: Map<string, number>): string[] {
	return [...counts.entries()]
		.sort((a, b) => Number(b[1]) - Number(a[1]) || Number(a[0]) - Number(b[0]))
		.map(([value, count]) => `${value}px: ${count}`);
}
