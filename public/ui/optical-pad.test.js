import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "bun:test";

const DIR = import.meta.dir;

function tokenValue(name) {
	const text = readFileSync(join(DIR, "tokens.css"), "utf8");
	const m = text.match(new RegExp(`${name}\\s*:\\s*([^;]+);`));
	expect(m, `${name} not defined in tokens.css`).not.toBeNull();
	return m[1].trim();
}

test("optical-pad tokens resolve to their literal px values", () => {
	expect(tokenValue("--p-optical-pad-6")).toBe("6px");
	expect(tokenValue("--p-optical-pad-10")).toBe("10px");
});

test("every optical-pad replacement resolves to the literal it replaced", () => {
	const sheets = readdirSync(DIR)
		.filter((n) => n.endsWith(".css"))
		.map((n) => readFileSync(join(DIR, n), "utf8"))
		.join("\n");
	const replacements = [...sheets.matchAll(/var\(--p-optical-pad-(6|10)\)/g)];
	expect(replacements.length).toBeGreaterThan(0);
	for (const r of replacements) {
		const px = r[1] === "6" ? "6px" : "10px";
		expect(tokenValue(`--p-optical-pad-${r[1]}`)).toBe(px);
	}
});
