// The scroll spy: which nav entry owns the marker for a given scroll position and
// layout, and how it recomputes after a resize.
import { expect, test } from "bun:test";
import { harness } from "./settings-index.harness.js";

test("Provider is active at scrollTop zero after layout, even with temporary rects", () => {
	const h = harness();
	try {
		for (const entry of h.entries) h.setTarget(entry, 0);
		h.settle();
		const buttons = h.buttons();
		expect(buttons[0].textContent).toBe("Provider");
		expect(buttons[0].getAttribute("aria-current")).toBe("true");
		expect(buttons.at(-1).getAttribute("aria-current")).toBeUndefined();
	} finally {
		h.restore();
	}
});

test("scrolling to the About heading makes About active", () => {
	const h = harness();
	try {
		h.container.scrollTop = 1000;
		h.setTarget(h.entries.at(-1), 1004);
		h.container.fire("scroll");
		const buttons = h.buttons();
		expect(buttons.at(-1).getAttribute("aria-current")).toBe("true");
		expect(buttons[0].getAttribute("aria-current")).toBeUndefined();
	} finally {
		h.restore();
	}
});

test("the section under the sticky head owns the marker, not the one above it", () => {
	const h = harness();
	try {
		const at = h.entries.findIndex((entry) => entry.label === "Appearance");
		expect(at).toBeGreaterThan(0);
		h.container.scrollTop = 2000;
		h.entries.forEach((entry, i) => {
			h.setTarget(entry, i < at ? -1000 : i === at ? 2030 : 9000);
		});
		h.container.fire("scroll");
		const buttons = h.buttons();
		expect(buttons[at].getAttribute("aria-current")).toBe("true");
		expect(buttons[at - 1].getAttribute("aria-current")).toBeUndefined();
	} finally {
		h.restore();
	}
});

test("a card boundary on the band owns the marker, not the section above", () => {
	// The frame's shape: the parked section's top border lands exactly on the 40px
	// band and its heading paints inside the card. The spy must read the card, not the head.
	const h = harness();
	try {
		const at = h.entries.findIndex((entry) => entry.label === "Appearance");
		h.container.scrollTop = 2000;
		h.entries.forEach((entry, i) => {
			h.setTarget(entry, i < at ? -1000 : i === at ? 2040 : 9000);
		});
		h.container.fire("scroll");
		const buttons = h.buttons();
		expect(buttons[at].getAttribute("aria-current")).toBe("true");
		expect(buttons[at - 1].getAttribute("aria-current")).toBeUndefined();
	} finally {
		h.restore();
	}
});

test("a card's sub-row takes the mark only once it crosses the band", () => {
	const h = harness();
	try {
		const sub = h.entries.findIndex((entry) => entry.label === "Enabled models");
		const card = h.entries[sub - 1];
		expect(card.section).toBe(h.entries[sub].section);
		h.container.scrollTop = 2000;
		for (const entry of h.entries) h.setTarget(entry, 9000);
		// Card boundary above the band, sub-heading still below it: the card row owns it.
		h.setTarget(card, 1900);
		h.setTarget(h.entries[sub], 2200);
		h.container.fire("scroll");
		expect(h.buttons()[sub - 1].getAttribute("aria-current")).toBe("true");
		expect(h.buttons()[sub].getAttribute("aria-current")).toBeUndefined();
		// Sub-heading reaches the band: it is its own anchor.
		h.setTarget(h.entries[sub], 2040);
		h.container.fire("scroll");
		expect(h.buttons()[sub].getAttribute("aria-current")).toBe("true");
		expect(h.buttons()[sub - 1].getAttribute("aria-current")).toBeUndefined();
	} finally {
		h.restore();
	}
});

test("a half-pixel scroll landing still marks the card at the band", () => {
	const h = harness();
	try {
		const at = h.entries.findIndex((entry) => entry.label === "Timeline");
		h.container.scrollTop = 2000;
		h.entries.forEach((entry, i) => {
			h.setTarget(entry, i < at ? -1000 : i === at ? 2040.5 : 9000);
		});
		h.container.fire("scroll");
		expect(h.buttons()[at].getAttribute("aria-current")).toBe("true");
	} finally {
		h.restore();
	}
});

test("the last section stays active at the bottom of the scroll", () => {
	const h = harness();
	try {
		h.container.scrollTop = 7200;
		h.container.clientHeight = 800;
		h.container.scrollHeight = 8000;
		for (const entry of h.entries) h.setTarget(entry, -1000);
		h.container.fire("scroll");
		expect(h.buttons().at(-1).getAttribute("aria-current")).toBe("true");
	} finally {
		h.restore();
	}
});

test("resize recomputes the active entry after layout settles", () => {
	const h = harness();
	try {
		h.container.scrollTop = 1000;
		h.setTarget(h.entries[0], 0);
		h.setTarget(h.entries[1], 1004);
		for (const entry of h.entries.slice(2)) h.setTarget(entry, 2000);
		h.fireResize();
		h.settle();
		expect(h.buttons()[1].getAttribute("aria-current")).toBe("true");
	} finally {
		h.restore();
	}
});
