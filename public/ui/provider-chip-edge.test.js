// The ragged edge has to survive the cascade, not just the sheet. settings-wave103.css
// owns the control floor for every settings button at (1,2,1):
//   #settings .settings button:not(.settings-index-link) { border: <hairline> solid <line> }
// and its `solid` shorthand beat the chip's old (1,2,0) rule, so the dashed edge never
// painted. These read the computed winner for a real mounted chip, so a later specificity
// change fails here instead of quietly returning a solid chip.
import { expect, test } from "bun:test";
import { harness } from "./provider-pane.harness.js";
import { chainOf, winner } from "./test-cascade.js";

test("the chip computes a dashed edge at rest and a solid, strong-line edge under the pointer", () => {
	const h = harness();
	try {
		const chain = chainOf(h.chips()[0]);
		const rest = winner("border-style", chain);
		expect(rest.value).toBe("dashed");
		expect(rest.spec).toEqual([1, 3, 0]); // class count alone outranks the floor's (1,2,1)
		// The floor still supplies the hairline colour, so the rest edge keeps its token.
		expect(winner("border-color", chain).value).toBe("var(--p-line)");
		// Hover is the documented "pressed is a step" behaviour: the edge solidifies.
		expect(winner("border-style", chain, { hover: true }).value).toBe("solid");
		expect(winner("border-color", chain, { hover: true }).value).toBe("var(--line-strong)");
		expect(winner("border-style", chain, { hover: true, active: true }).value).toBe("solid");
		// A chip is never disabled by the pane, but the edge must not flip if one ever is.
		expect(winner("border-style", chain, { disabled: true }).value).toBe("dashed");
	} finally {
		h.restore();
	}
});

test("the probe itself catches a weakened chip selector", () => {
	const floor = "#settings .settings button:not(.settings-index-link) { border: 1px solid var(--p-line); }";
	const weak = "#settings .settings .preset-chip { border-style: dashed; }";
	const strong = "#settings .settings .field-presets > .preset-chip { border-style: dashed; }";
	const chain = [
		{ tag: "div", id: "settings", classes: ["settings-root"], attrs: {}, children: 1, index: 0, siblings: 1 },
		{ tag: "form", id: "", classes: ["settings"], attrs: {}, children: 1, index: 0, siblings: 1 },
		{ tag: "div", id: "", classes: ["field-presets"], attrs: {}, children: 1, index: 0, siblings: 1 },
		{ tag: "button", id: "", classes: ["preset-chip"], attrs: { type: "button" }, children: 0, index: 0, siblings: 1 },
	];
	const sheets = [
		{ path: "floor.css", css: floor },
		{ path: "chip-weak.css", css: weak },
		{ path: "chip-strong.css", css: strong },
	];
	expect(winner("border-style", chain, {}, sheets.slice(0, 2)).value).toBe("solid");
	expect(winner("border-style", chain, {}, sheets).value).toBe("dashed");
});
