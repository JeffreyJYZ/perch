// A save carries the accent chosen in the appearance pane, so the two panes agree on
// one setting.
import { expect, test } from "bun:test";
import { flush, harness } from "./settings.pane.harness.js";

test("Save settings carries the accent chosen in the appearance pane", async () => {
	const h = harness({ accent: "green" });
	try {
		h.byAria("Teal").fire("click");
		h.form().fire("submit");
		await flush();
		const saves = h.commands.filter(([name]) => name === "settings.save");
		expect(saves.at(-1)?.[1].accent).toBe("teal");
	} finally {
		h.restore();
	}
});
