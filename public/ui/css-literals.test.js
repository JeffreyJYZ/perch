// Wave 95, colour literals live only in the token layer. The declared exception is
// tokens.css plus the tokens-extra.css it imports: both are custom-property tables.
// Every other stylesheet under public/ must consume a --p- token instead of painting
// a raw hex/rgb/hsl/named value, so a theme switch can never leave a dark slab behind.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "bun:test";

const ROOT = join(import.meta.dir, "..");
const TOKEN_LAYER = new Set(["tokens.css", "tokens-extra.css", "tokens-offscale.css"]);
const COLOUR =
	/(#[0-9a-fA-F]{3,8}\b|rgba?\([^)]*\)|hsla?\([^)]*\)|(?<![\w-])(?:transparent|white|black|red|green|blue|yellow|orange|gray|grey|gold|silver|navy|teal|purple|pink|brown|cyan|magenta|lime|maroon|olive|aqua|fuchsia)\b)/g;

function sheets(dir = ROOT, prefix = "") {
	return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
		const relative = prefix ? `${prefix}/${entry.name}` : entry.name;
		if (entry.isDirectory()) return sheets(join(dir, entry.name), relative);
		if (!entry.name.endsWith(".css") || TOKEN_LAYER.has(entry.name)) return [];
		return [{ name: relative, text: readFileSync(join(dir, entry.name), "utf8") }];
	});
}

function literals(text) {
	const uncommented = text.replace(/\/\*[\s\S]*?\*\//g, "");
	const found = [];
	for (const declaration of uncommented.matchAll(/([\w-]+)\s*:\s*([^;{}]+)[;}]/g)) {
		for (const colour of declaration[2].matchAll(COLOUR)) found.push(colour[0]);
	}
	return found;
}

const extra = readFileSync(join(import.meta.dir, "tokens-extra.css"), "utf8");
const block = (selector) => {
	const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
	const match = extra.match(new RegExp(`${escaped}\\s*\\{([^}]*)\\}`));
	expect(match).not.toBeNull();
	return new Map(
		[...match[1].matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)].map((entry) => [
			entry[1],
			entry[2].trim(),
		]),
	);
};
const dark = block(":root");
const light = block('[data-theme="light"]');

test("no literal colour outside the token layer", () => {
	const offenders = sheets().flatMap((sheet) =>
		literals(sheet.text).map((literal) => `${sheet.name}: ${literal}`),
	);
	expect(offenders, `literal colours:\n${offenders.join("\n")}`).toEqual([]);
});

test("every wave-95 token has a dark value and a light value", () => {
	const names = [...dark.keys()];
	expect(names.length).toBeGreaterThan(30);
	for (const name of names) expect(light.has(name), `${name} has no light value`).toBe(true);
	expect(light.get("--p-dialog-sheet")).toBe("#ffffff");
	expect(light.get("--p-base-canvas")).toBe("var(--p-bg-canvas)");
	expect(dark.get("--p-dialog-sheet")).toBe("#0e1115");
	expect(dark.get("--p-base-canvas")).toBe("var(--p-bg-canvas)");
});

test("tokens.css imports the extra token table before its own declarations", () => {
	const tokens = readFileSync(join(import.meta.dir, "tokens.css"), "utf8");
	expect(tokens).toContain('@import "./tokens-extra.css";');
	expect(tokens.indexOf("@import")).toBeLessThan(tokens.indexOf(":root"));
});
