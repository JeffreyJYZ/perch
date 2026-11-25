// Wave 77: model.list is asynchronous. The picker shows one status row while it
// resolves, and never presents that row as a selectable model.

import { expect, test } from "bun:test";
import { find, textOf } from "./test-dom.js";
import { PENDING_LINE, EMPTY_LINE } from "./model-picker.js";
import { harness } from "./model-picker.harness.js";

const gate = () => {
	let release;
	const promise = new Promise((resolve) => { release = resolve; });
	return { promise, release };
};
const wireModels = (h) => h.wire.filter(([name]) => name === "model.list");

test("pending row shows first, then the resolved list replaces it", async () => {
	const held = gate();
	const h = await harness(() => held.promise);
	try {
		h.picker.open();
		await Bun.sleep(0);
		expect(textOf(find(h.host, "pick-pending"))).toBe(PENDING_LINE);
		expect(find(h.host, "pick-list").children).toHaveLength(1);
		expect(h.picker.rows()).toHaveLength(0);
		// The filter and the REASONING row are above the list and never shift.
		expect(find(h.host, "pick-input")).toBeTruthy();
		expect(find(h.host, "pick-variant")).toBeTruthy();

		held.release([{ id: "acme/only" }]);
		await Bun.sleep(0);
		expect(find(h.host, "pick-pending")).toBeNull();
		expect(h.picker.rows()).toHaveLength(1);
		expect(textOf(h.picker.rows()[0])).toContain("acme/only");
	} finally {
		h.restore();
	}
});

test("Arrow keys skip the status row and change no selection, save or favorite", async () => {
	const held = gate();
	const h = await harness(() => held.promise);
	try {
		h.picker.open();
		await Bun.sleep(0);
		h.picker.input.fire("keydown", { key: "ArrowDown" });
		h.picker.input.fire("keydown", { key: "ArrowUp" });
		expect(h.picker.rows()).toHaveLength(0);
		expect(h.picker.input.getAttribute("aria-activedescendant")).toBe("");
		expect(h.commands).toHaveLength(0);

		held.release([{ id: "a/model" }, { id: "b/model" }]);
		await Bun.sleep(0);
		h.picker.input.fire("keydown", { key: "ArrowDown" });
		expect(h.picker.rows()[1].getAttribute("aria-selected")).toBe("true");
	} finally {
		h.restore();
	}
});

test("a resolved empty list shows one muted status row and no selectable rows", async () => {
	const h = await harness([]);
	try {
		await h.open();
		expect(textOf(find(h.host, "pick-empty"))).toBe(EMPTY_LINE);
		expect(find(h.host, "pick-list").children).toHaveLength(1);
		expect(h.picker.rows()).toHaveLength(0);
		h.picker.input.fire("keydown", { key: "ArrowDown" });
		expect(h.commands).toHaveLength(0);
	} finally {
		h.restore();
	}
});

test("failure shows the designed notice and Retry re-invokes model.list", async () => {
	let attempt = 0;
	const h = await harness(() =>
		attempt++ === 0 ? new Error("provider key is not set") : [{ id: "acme/only" }],
	);
	try {
		await h.open();
		expect(textOf(find(h.host, "pick-notice-title"))).toBe("No provider key");
		expect(textOf(find(h.host, "pick-notice-reason"))).toBe("provider key is not set");
		expect(wireModels(h)).toHaveLength(1);
		expect(h.picker.rows()).toHaveLength(0);

		find(h.host, "pick-retry").click();
		await Bun.sleep(0);
		expect(wireModels(h)).toHaveLength(2);
		expect(find(h.host, "pick-error")).toBeNull();
		expect(h.picker.rows()).toHaveLength(1);
		expect(textOf(h.picker.rows()[0])).toContain("acme/only");
	} finally {
		h.restore();
	}
});

const reasoning = (h) => {
	expect(find(h.host, "pick-variant")).toBeTruthy();
	expect(h.picker.variant.buttons.map((button) => button.textContent)).toEqual(["Low", "Medium", "High"]);
	h.picker.variant.buttons[2].fire("click");
	expect(h.picker.variant.variant()).toBe("high");
	expect(h.commands.at(-1)).toEqual(["settings.save", { variant: "high" }]);
	expect(h.picker.isOpen()).toBe(true);
};

test("the REASONING row stays usable while the list is pending", async () => {
	const held = gate();
	const h = await harness(() => held.promise);
	try {
		h.picker.open();
		await Bun.sleep(0);
		reasoning(h);
	} finally {
		h.restore();
	}
});

test("the REASONING row stays usable on an empty list", async () => {
	const h = await harness([]);
	try {
		await h.open();
		reasoning(h);
	} finally {
		h.restore();
	}
});

test("the REASONING row stays usable after a failure", async () => {
	const h = await harness(new Error("provider key is not set"));
	try {
		await h.open();
		reasoning(h);
	} finally {
		h.restore();
	}
});
