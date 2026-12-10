/** The entry stays orchestration-only: under the cap, with every import a real export. */
import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const CAP = 200;
const here = import.meta.dir;
const entryPath = join(here, "..", "capture-surfaces.ts");
const entry = readFileSync(entryPath, "utf8");
const lines = (path: string) => readFileSync(path, "utf8").split("\n").length;

test("entry file stays under the line cap", () => {
	expect(lines(entryPath)).toBeLessThan(CAP);
});

const modules = [
	"activation",
	"boot",
	"evidence",
	"luminance",
	"lock",
	"metrics",
	"native",
	"native-shot",
	"overlay",
	"processes",
	"shoot",
	"surfaces",
	"util",
	"worktree",
];

test.each(modules)("%s.ts stays under the line cap", (name) => {
	expect(lines(join(here, `${name}.ts`))).toBeLessThan(CAP);
});

test("every value the entry imports is exported by its module", async () => {
	const pattern = /import\s*\{([^}]+)\}\s*from\s*"\.\/capture-surfaces\/([a-z-]+)\.ts"/g;
	const imports = [...entry.matchAll(pattern)];
	expect(imports.length).toBeGreaterThan(0);
	for (const match of imports) {
		const names = match[1]!
			.split(",")
			.map((name) => name.trim())
			.filter((name) => name && !name.startsWith("type "));
		const module = (await import(`./${match[2]}.ts`)) as Record<string, unknown>;
		for (const name of names) expect(Object.hasOwn(module, name)).toBe(true);
	}
});
