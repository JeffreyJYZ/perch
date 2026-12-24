import { expect, test } from "bun:test";
import { clearForcedTheme, effectiveTheme, setForcedTheme } from "./theme-effective.ts";

test("with no override the stored preference decides", () => {
	clearForcedTheme();
	expect(effectiveTheme("light")).toBe("light");
	expect(effectiveTheme("dark")).toBe("dark");
	expect(effectiveTheme("sepia")).toBe("dark");
});

test("a dev override wins over the stored value until cleared", () => {
	clearForcedTheme();
	setForcedTheme("light");
	expect(effectiveTheme("dark")).toBe("light");
	setForcedTheme("dark");
	expect(effectiveTheme("light")).toBe("dark");
	clearForcedTheme();
	expect(effectiveTheme("light")).toBe("light");
});
