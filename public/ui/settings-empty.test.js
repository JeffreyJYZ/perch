// The empty-state sheet owns the separator contract the geometry audit measures:
// a card head draws the one hairline that closes its band, and the empty copy
// under it must not draw a second. That exclusion lives in wave107's divider
// selector, not in a higher-specificity fight here, so this sheet carries no
// !important at all. The box stays its content (no fixed height), and the last
// row gap stays because wave107 pays it out of the card inset, which keeps the
// card's foot the inset alone.
import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";

const read = (name) => readFileSync(new URL(name, import.meta.url), "utf8");

function block(css, selector) {
	const at = css.indexOf(`${selector} {`);
	expect(at).toBeGreaterThanOrEqual(0);
	return css.slice(at, css.indexOf("}", at) + 1);
}

const EMPTY_RULE =
	"#settings .settings .settings-models > .settings-empty,\n#settings .settings .settings-worktrees > .settings-empty";

test("the sheet loads after the pane sheet, so its rules are the last word", () => {
	const page = read("../index.html");
	expect(page).toContain('href="/ui/settings-empty.css"');
	expect(page.indexOf("settings-pane.css")).toBeLessThan(page.indexOf("settings-empty.css"));
});

test("no !important anywhere in the sheet", () => {
	// An override by force is not a decision: the next change to this copy would
	// need a second !important. The exclusion belongs in wave107's selector.
	expect(read("./settings-empty.css")).not.toContain("!important");
});

test("the sheet does not cancel the divider at all: wave107 never applies it", () => {
	const rule = block(read("./settings-empty.css"), EMPTY_RULE);
	expect(rule).not.toContain("border-top");
	expect(rule).not.toContain("padding-top");
	// One gap under the head comes from the copy's own top margin.
	expect(rule).toContain("margin: var(--p-space-3) 0 var(--sw103-field-gap)");
});

test("head plus copy, never a fixed height", () => {
	const rule = block(read("./settings-empty.css"), EMPTY_RULE);
	expect(rule).not.toMatch(/(?:^|[;{])\s*(?:min-)?height\s*:/);
	const card = block(
		read("./settings-wave103.css"),
		"#settings .settings > :not(.settings-index):not(.control-note):not(button)",
	);
	expect(card).not.toMatch(/(?:^|[;{])\s*(?:min-)?height\s*:/);
});
