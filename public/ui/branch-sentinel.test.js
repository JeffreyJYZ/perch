// One branch sentinel for every chip. The inspector and header both say NO_BRANCH,
// and no shipped module may render the old "(no branch)" placeholder.

import { expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";

const DIR = new URL("./", import.meta.url);
const MODULES = readdirSync(DIR).filter((file) => file.endsWith(".js") && !file.includes(".test."));
const read = (file) => readFileSync(new URL(`./${file}`, DIR), "utf8");

test("no shipped module renders the literal (no branch)", () => {
	for (const file of MODULES) {
		expect(read(file), file).not.toContain("(no branch)");
	}
});

test("every branch chip shares the one sentinel", () => {
	expect(read("header-facts.js")).toContain('export const NO_BRANCH = "—"');
	for (const file of ["session-branch.js", "panes.js", "panes-mount.js", "session-details.js"]) {
		const source = read(file);
		expect(source, file).toContain("NO_BRANCH");
		expect(source, file).toMatch(/import \{[^}]*NO_BRANCH[^}]*\} from "\.\/header-facts\.js"/);
	}
});
