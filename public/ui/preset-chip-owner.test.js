// The preset chip has one owner: provider-pane.css. Three sheets used to style it
// (provider-pane.css, settings-rows-fields.css, settings-wave103.css), so a hover fix
// aimed anywhere restyled the chip three sections away. A fourth sheet that names the
// class fails here instead of winning by load order.
import { expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const STYLES = join(import.meta.dir, "..");
const OWNER = "ui/provider-pane.css";
const CLASS = ".preset-chip";
const sheets = readdirSync(STYLES, { recursive: true })
	.map(String)
	.filter((name) => name.endsWith(".css"));

function declares(file) {
	return readFileSync(join(STYLES, file), "utf8").includes(CLASS);
}

test(`only ${OWNER} declares ${CLASS}`, () => {
	const offenders = sheets.filter((file) => file !== OWNER && declares(file));
	expect(offenders).toEqual([]);
});

test("the owner keeps the chip's whole recipe, including the dead steps", () => {
	const own = readFileSync(join(STYLES, OWNER), "utf8");
	for (const decl of [
		"min-height: 30px",
		"padding: 5px 12px",
		"border: 1px solid var(--line)",
		"color: var(--text-muted)",
		"border-style: dashed",
		"border-color: var(--line-strong)",
		"color: var(--text-base)",
		"transform: translateY(1px)",
	])
		expect(own).toContain(decl);
});
