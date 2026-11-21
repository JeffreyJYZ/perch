// The Timeline group is plain DOM: two native selects, no framework and no save of its own.
import { expect, test } from "bun:test";
import { make, textOf } from "./test-dom.js";

globalThis.document = { createElement: make };
const { mountTimeline } = await import("./settings-timeline.js");

function field() {
	const section = mountTimeline();
	const [widthRow, densityRow] = section.element.children.slice(1);
	return {
		section,
		width: widthRow.children[0].children[0],
		density: densityRow.children[0].children[0],
	};
}

test("the group has a Timeline heading and two labelled selects", () => {
	const { section, width, density } = field();
	expect(section.element.id).toBe("section-timeline");
	expect(textOf(section.element)).toContain("Timeline");
	expect(textOf(section.element)).toContain("Width");
	expect(textOf(section.element)).toContain("Density");
	expect(width.getAttribute("aria-label")).toBe("Timeline width");
	expect(density.getAttribute("aria-label")).toBe("Timeline density");
	expect(width.children.map((o) => o.textContent)).toEqual(["Narrow", "Standard", "Wide"]);
	expect(density.children.map((o) => o.textContent)).toEqual(["Comfortable", "Compact"]);
});

test("an absent setting renders Standard/Comfortable", () => {
	const { section, width, density } = field();
	section.render({});
	expect(width.value).toBe("standard");
	expect(density.value).toBe("comfortable");
	expect(section.read()).toEqual({ timelineWidth: "standard", density: "comfortable" });
});

test("saved values render and read back", () => {
	const { section, width, density } = field();
	section.render({ timelineWidth: "wide", density: "compact" });
	expect(width.value).toBe("wide");
	expect(density.value).toBe("compact");
	expect(section.read()).toEqual({ timelineWidth: "wide", density: "compact" });
});

test("a change applies the layout before Save", () => {
	const previous = globalThis.document;
	const vars = {};
	globalThis.document = {
		createElement: make,
		documentElement: { style: { setProperty(name, value) { vars[name] = value; } } },
	};
	try {
		const { width } = field();
		width.value = "wide";
		width.fire("change");
		expect(vars["--transcript-width"]).toBe("56rem");
	} finally {
		globalThis.document = previous;
	}
});
