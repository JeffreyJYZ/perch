// Wave 107, one separator between a section head and the first group under it.
// A head draws its own hairline; the group after it must not repeat that edge.
import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";

const read = (name) => readFileSync(new URL(name, import.meta.url), "utf8");
const W107 = read("./settings-wave107.css");
const W103 = read("./settings-wave103.css");

function block(css, selector) {
	const at = css.indexOf(`${selector} {`);
	expect(at).toBeGreaterThanOrEqual(0);
	return css.slice(at, css.indexOf("}", at) + 1);
}

/** A block whose first selector line ends in a comma, so it is not `sel {`. */
function group(css, selector) {
	const at = css.indexOf(selector);
	expect(at).toBeGreaterThanOrEqual(0);
	return css.slice(at, css.indexOf("}", at) + 1);
}

test("the head owns the section separator", () => {
	const head = block(W103, "#settings .settings > :not(.settings-index) > .field-label,\n#settings .settings > :not(.settings-index) > .label");
	expect(head).toContain("border-bottom: var(--p-hairline) solid var(--p-line)");
});

test("the group after a head does not repeat that edge", () => {
	const rule = group(
		W107,
		"#settings .settings > :not(.settings-index) > .field-label + :not(input):not(select):not(button):not(textarea)",
	);
	expect(rule).toContain("border-top: 0");
	// Every head shape the pane paints is cancelled; one declaration, never two.
	for (const head of [".label +", "h3.field-label +"]) {
		expect(rule).toContain(head);
	}
	// The empty cards' copy cancels its own edge in settings-empty.css, not here.
	expect(W107).not.toContain("p:not(:first-child)");
	// A control's own box is not a separator, so a head followed by one keeps its look.
	for (const control of ["input", "select", "button", "textarea"]) {
		expect(W107).toContain(`:not(${control})`);
	}
});

test("the divider still exists for every later group, and skips the empty copy", () => {
	// The exclusion is the fix: an empty card's copy is the card's own text, not a
	// group after the head, so the divider never matches it. The selector list form
	// keeps the divider's specificity where the head-adjacency cancellation expects
	// it; a second :not() here would outrank that rule and repaint every first group.
	const divider = block(
		W107,
		"#settings .settings > :not(.settings-index) > :not(.settings-empty, :first-child)",
	);
	expect(divider).toContain("border-top: var(--p-hairline) solid var(--p-line)");
	expect(divider).toContain("padding-top: var(--sw103-field-gap)");
	expect(divider).toContain(".settings-empty");
});

test("the sheet's margin reset leaves the copy and the model id their own gap", () => {
	// The copy's top margin and the free-text model id's top margin are owned by
	// settings-empty.css; forcing a zero here is what made that sheet reach for
	// !important. :where() keeps this reset's weight unchanged by the exclusion.
	const reset = block(
		W107,
		"#settings .settings section > :where(:not(.settings-empty)),\n#settings .settings .field > :where(:not(.settings-empty, .model-id)),\n#settings .settings .provider-pane > *,\n#settings .settings .settings-appearance-accent > *,\n#settings .settings .connect-pane > *",
	);
	expect(reset).toContain("margin: 0 0 var(--sw103-field-gap) !important");
	expect(reset).toContain(":not(.settings-empty, .model-id)");
});

test("a label that wraps its control is not a head band", () => {
	// A wrapping label is a row whose head band would land under the control it
	// holds, dividing it from nothing, so the row draws no edge.
	const rule = block(
		W107,
		"#settings .settings > :not(.settings-index) > .field-label:has(input, select, textarea),\n#settings .settings > :not(.settings-index) > .label:has(input, select, textarea)",
	);
	expect(rule).toContain("border-bottom: 0");
	expect(rule).toContain("padding: 0");
	expect(rule).toContain("var(--sw103-label-gap)");
});

test("the enabled-models group label draws no edge and no heading weight", () => {
	// It is a label inside the MODEL card, not a card head: the divider above it
	// and the head band below it are both cancelled, and the UA h3 weight gives
	// way to the label's own so it cannot read as a second-level title.
	const rule = block(W107, "#settings .settings > .settings-models > h3.field-label");
	expect(rule).toContain("border-top: 0");
	expect(rule).toContain("border-bottom: 0");
	expect(rule).toContain("font-weight: normal");
});

test("a card's foot is its own inset, not the inset plus a gap", () => {
	// The last row's rhythm gap is paid out of the inset, so the gap measured from
	// the last painted row to the card's border is the inset alone.
	const rule = block(
		W107,
		"#settings .settings > :not(.settings-index):not(.control-note):not(button):not(:has(> .skills-list))",
	);
	expect(rule).toContain("padding-bottom: calc(var(--sw103-inset) - var(--sw103-field-gap))");
	// A hidden trailing note is still the last child, so no last-child/last-of-type
	// reset can find the last painted row; the arithmetic is invariant to it.
	expect(rule).not.toContain(":last-");
});

test("the fix adds no colour and no literal measure", () => {
	const at = W107.indexOf("/* One hairline per section head");
	expect(at).toBeGreaterThanOrEqual(0);
	// Scoped to the separator fix itself: later blocks own their own measures
	// (the under-719px breakpoint repeats the index sheet's one value).
	const end = W107.indexOf("/* Enabled models is a group label", at);
	expect(end).toBeGreaterThan(at);
	const added = W107.slice(at, end);
	expect(added).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
	expect(added).not.toMatch(/\d+px\b/);
});

test("a card whose head is nested in its first field draws the head hairline", () => {
	// The wave103 head rule only reaches a direct-child label, so the Model
	// card, whose head sits in the `.field` wrapper that is its first child,
	// drew no rule and its band never closed. A `:has(direct head)` guard
	// would miss it (the Enabled-models sub-head is a direct label), so the
	// wrapper's `:first-child` position is the discriminator: every card
	// with a direct head starts with that head, not with a wrapper.
	const rule = block(
		W107,
		"#settings .settings > :not(.settings-index) > .field:first-child > .field-label:first-child",
	);
	expect(rule).toContain("border-bottom: var(--p-hairline) solid var(--p-line)");
	expect(rule).toContain("padding-bottom: var(--p-space-3)");
});

test("cards are centred: the auto inline margins outrank the wave103 shorthand", () => {
	// Wave93 declared the centring, but wave103's ID-weighted `margin`
	// shorthand zeroed the inline margins, so the column hugged the nav side.
	// Restated at the same weight in this later sheet, the auto margins apply
	// and the gutters beside the 46rem measure come out equal.
	const card = block(W107, "#settings .settings > :not(.settings-index):not(.control-note):not(button)");
	expect(card).toContain("margin-inline: auto");
	expect(card).toContain("margin-top: 0");
	const form = block(W107, "#settings .settings");
	expect(form).toContain("row-gap: var(--sw103-section-gap)");
	expect(form).toContain("padding-top: calc(var(--sw103-inset) + var(--sw103-section-gap))");
});

test("between cards there is one gap, owned by the grid row gap", () => {
	// Per-card top margins are what let card types separate by different
	// values; the form's row gap is the single separator now. In the block
	// layout under the index breakpoint row-gap is inert, so the same value
	// returns to the card margin there, at the index sheet's breakpoint.
	const form = block(W107, "#settings .settings");
	expect(form).toContain("row-gap: var(--sw103-section-gap)");
	const media = W107.slice(W107.indexOf("@media (max-width: 719px)"));
	expect(media).toContain("margin-top: var(--sw103-section-gap)");
	expect(media).toContain("padding-top: var(--sw103-inset)");
});
