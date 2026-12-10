// The empty-state sheet owns the separator contract the geometry audit measures:
// a card head draws the one hairline that closes its band, and the empty copy
// under it must not draw a second. The group divider the pane sheet applies to
// every later child paints exactly that second hairline, so the copy cancels the
// divider's border and its padding here. The box stays its content (no fixed
// height), and the last-row gap stays because wave107 pays it out of the card
// inset, which keeps the card's foot the inset alone.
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

test("the sheet loads after the pane sheet, so its cancellation is the last word", () => {
	const page = read("../index.html");
	expect(page).toContain('href="/ui/settings-empty.css"');
	expect(page.indexOf("settings-pane.css")).toBeLessThan(page.indexOf("settings-empty.css"));
});

test("the empty copy is not a group: it cancels the divider and its padding", () => {
	const rule = block(read("./settings-empty.css"), EMPTY_RULE);
	expect(rule).toContain("border-top: 0 !important");
	expect(rule).toContain("padding-top: 0 !important");
	// One gap under the head comes from the copy's own lead, not the divider's.
	expect(rule).toContain("margin-top: var(--p-space-3)");
	// The last row keeps its bottom gap: wave107 pays that gap out of the inset,
	// so the foot stays the inset alone.
	expect(rule).not.toMatch(/(?:^|[;{])\s*margin\s*:/);
	expect(rule).not.toMatch(/(?:^|[;{])\s*margin-bottom\s*:/);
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
