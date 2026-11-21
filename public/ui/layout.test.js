// Layout tokens are pure data plus one root writer. No DOM library, no network.
import { expect, test } from "bun:test";
import { make } from "./test-dom.js";
import { apply, isRaised, tokens } from "./layout.js";

function harness(transcript) {
	const previous = globalThis.document;
	const vars = {};
	globalThis.document = {
		documentElement: { style: { setProperty(name, value) { vars[name] = value; } } },
		...(transcript ? { getElementById: (id) => (id === "transcript" ? transcript : null) } : {}),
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

test("Custom sets the requested rem and an invalid value keeps the standard width", () => {
	const h = harness();
	try {
		expect(tokens({ timelineWidth: "custom", customWidth: 60 })["--transcript-width"]).toBe("60rem");
		expect(tokens({ timelineWidth: "custom", customWidth: "60" })["--transcript-width"]).toBe("60rem");
		expect(tokens({ timelineWidth: "custom", customWidth: 4 })["--transcript-width"]).toBe("48rem");
		expect(tokens({ timelineWidth: "custom", customWidth: "" })["--transcript-width"]).toBe("48rem");
	} finally {
		h.restore();
	}
});

test("Raised toggles the transcript panel class and Canvas removes it", () => {
	const transcript = make("div");
	const h = harness(transcript);
	try {
		expect(isRaised({ timelineBackground: "raised" })).toBe(true);
		apply({ timelineBackground: "raised" });
		expect(transcript.classList.contains("transcript-panel")).toBe(true);
		apply({ timelineBackground: "canvas" });
		expect(transcript.classList.contains("transcript-panel")).toBe(false);
		apply({});
		expect(transcript.classList.contains("transcript-panel")).toBe(false);
	} finally {
		h.restore();
	}
});
