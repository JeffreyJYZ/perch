// The Timeline group is plain DOM: native selects, a revealed number field and one
// polite hint line. No framework and no save of its own.
import { expect, test } from "bun:test";
import { make, textOf } from "./test-dom.js";

globalThis.document = { createElement: make };
const { mountTimeline } = await import("./settings-timeline.js");

function field() {
	const section = mountTimeline();
	const [widthRow, densityRow, backgroundRow, customRow] = section.element.children.slice(1);
	return {
		section,
		width: widthRow.children[0].children[0],
		density: densityRow.children[0].children[0],
		background: backgroundRow.children[0].children[0],
		customRow,
		custom: customRow.children[0].children[0],
		hint: customRow.children[1],
	};
}

function withDoc(fn) {
	const previous = globalThis.document;
	const vars = {};
	const transcript = make("div");
	globalThis.document = {
		createElement: make,
		documentElement: { style: { setProperty(name, value) { vars[name] = value; } } },
		getElementById: (id) => (id === "transcript" ? transcript : null),
	};
	try {
		return fn({ vars, transcript });
	} finally {
		globalThis.document = previous;
	}
}

test("the group has a Timeline heading and three labelled selects", () => {
	const { section, width, density, background, custom, customRow } = field();
	expect(section.element.id).toBe("section-timeline");
	expect(textOf(section.element)).toContain("Timeline");
	expect(textOf(section.element)).toContain("Width");
	expect(textOf(section.element)).toContain("Density");
	expect(textOf(section.element)).toContain("Background");
	expect(width.getAttribute("aria-label")).toBe("Timeline width");
	expect(density.getAttribute("aria-label")).toBe("Timeline density");
	expect(background.getAttribute("aria-label")).toBe("Timeline background");
	expect(width.children.map((o) => o.textContent)).toEqual(["Narrow", "Standard", "Wide", "Custom"]);
	expect(background.children.map((o) => o.textContent)).toEqual(["Canvas", "Raised"]);
	expect(custom.type).toBe("number");
	expect(custom.min).toBe("32");
	expect(custom.max).toBe("72");
	expect(customRow.hidden).toBe(true);
});

test("an absent setting renders Standard/Comfortable/Canvas and writes no custom key", () => {
	const { section, width, density, background } = field();
	section.render({});
	expect(width.value).toBe("standard");
	expect(density.value).toBe("comfortable");
	expect(background.value).toBe("canvas");
	expect(section.read()).toEqual({
		timelineWidth: "standard",
		timelineBackground: "canvas",
		density: "comfortable",
	});
});

test("saved values render and read back", () => {
	const { section, width, density, background } = field();
	section.render({ timelineWidth: "wide", density: "compact", timelineBackground: "raised" });
	expect(width.value).toBe("wide");
	expect(density.value).toBe("compact");
	expect(background.value).toBe("raised");
	expect(section.read()).toEqual({
		timelineWidth: "wide",
		timelineBackground: "raised",
		density: "compact",
	});
});

test("a change applies the layout before Save", () => withDoc(({ vars }) => {
	const { width } = field();
	width.value = "wide";
	width.fire("change");
	expect(vars["--transcript-width"]).toBe("56rem");
}));

test("Raised adds the panel class and Canvas removes it", () => withDoc(({ transcript }) => {
	const { background } = field();
	background.value = "raised";
	background.fire("change");
	expect(transcript.classList.contains("transcript-panel")).toBe(true);
	background.value = "canvas";
	background.fire("change");
	expect(transcript.classList.contains("transcript-panel")).toBe(false);
}));

test("Custom 60 sets --transcript-width to 60rem", () => withDoc(({ vars }) => {
	const { section, width, custom } = field();
	width.value = "custom";
	width.fire("change");
	custom.value = "60";
	custom.fire("input");
	expect(section.read().customWidth).toBe(60);
	expect(vars["--transcript-width"]).toBe("60rem");
}));

test("an empty custom value keeps the previous width and shows one line", () =>
	withDoc(({ vars }) => {
		const { section, width, custom, hint } = field();
		width.value = "custom";
		width.fire("change");
		custom.value = "60";
		custom.fire("input");
		custom.value = "";
		custom.fire("change");
		expect(vars["--transcript-width"]).toBe("60rem");
		expect(section.read().customWidth).toBe(60);
		expect(hint.textContent.length).toBeGreaterThan(0);
		expect(hint.textContent.split("\n").length).toBe(1);
		expect(custom.getAttribute("aria-invalid")).toBe("true");
		custom.fire("change");
		expect(hint.textContent.split("\n").length).toBe(1); // one line, never stacked
	}));
