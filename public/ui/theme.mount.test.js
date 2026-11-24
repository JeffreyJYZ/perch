// First paint belongs to the boot script: importing theme.js must never reset it.
import { expect, test } from "bun:test";

const root = {
	style: { setProperty() {} },
	dataset: { theme: "light" },
};
globalThis.document = { documentElement: root };
globalThis.window = {};
globalThis.MutationObserver = class {
	observe() {}
};

await import("./theme.js?mount-light");

test("mount keeps a pre-paint light theme", () => {
	expect(root.dataset.theme).toBe("light");
});
