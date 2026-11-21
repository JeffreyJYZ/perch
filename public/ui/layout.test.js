// Layout tokens are pure data plus one root writer. No DOM library, no network.
import { expect, test } from "bun:test";
import { apply, tokens } from "./layout.js";

function harness() {
	const previous = globalThis.document;
	const vars = {};
	globalThis.document = {
		documentElement: { style: { setProperty(name, value) { vars[name] = value; } } },
	};
	return { vars, restore: () => { globalThis.document = previous; } };
}

test("an absent setting renders Standard/Comfortable", () => {
	const h = harness();
	try {
		const vars = apply({});
		expect(vars).toEqual({
			"--transcript-width": "48rem",
			"--density-gap": "8px",
			"--density-line-height": "1.5",
		});
		expect(h.vars).toEqual(vars);
	} finally {
		h.restore();
	}
});

test("Wide sets 56rem and Compact sets the tighter values", () => {
	const h = harness();
	try {
		expect(apply({ timelineWidth: "wide", density: "compact" })).toEqual({
			"--transcript-width": "56rem",
			"--density-gap": "4px",
			"--density-line-height": "1.35",
		});
		expect(h.vars["--transcript-width"]).toBe("56rem");
		expect(h.vars["--density-gap"]).toBe("4px");
	} finally {
		h.restore();
	}
});

test("Narrow sets 40rem and unknown values fall back without writing keys", () => {
	const h = harness();
	try {
		expect(tokens({ timelineWidth: "narrow", density: "unknown" })).toEqual({
			"--transcript-width": "40rem",
			"--density-gap": "8px",
			"--density-line-height": "1.5",
		});
		expect(tokens({ timelineWidth: "__proto__" })["--transcript-width"]).toBe("48rem");
	} finally {
		h.restore();
	}
});
