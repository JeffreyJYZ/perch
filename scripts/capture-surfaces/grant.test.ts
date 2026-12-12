import { expect, test } from "bun:test";
import probe from "../../crust.probe.config.ts";
import shipped from "../../crust.config.ts";

type Config = {
	windows?: Array<{ width?: number; height?: number; minHeight?: number; [key: string]: unknown }>;
	security: {
		capabilities: Array<{ name: string; actions?: string[] }>;
		grants: Record<string, string[]>;
	};
	testing?: { activation?: string; space?: string };
};

const windowActions = (config: Config) =>
	config.security.capabilities.find((capability) => capability.name === "window")?.actions ?? [];
const actionsOf = (config: Config, name: string) =>
	config.security.capabilities.find((capability) => capability.name === name)?.actions ?? [];

test("the probe config grants no raise verbs to the main window", () => {
	expect(windowActions(probe)).not.toContain("window:setAlwaysOnTop");
	expect(windowActions(probe)).not.toContain("window:isAlwaysOnTop");
	expect(probe.security.grants.main).toContain("window");
	expect(probe.testing?.activation).toBe("none");
	// `testing.space: "own"` is what lets the probe measure while the owner works.
	expect(probe.testing?.space).toBe("own");
	// Every shipped action stays granted; the probe only adds the hold pair and the release read.
	for (const action of windowActions(shipped)) expect(windowActions(probe)).toContain(action);
});

test("the probe config grants the hold pair and the release-marker read, and only there", () => {
	expect(actionsOf(probe, "testing")).toContain("testing:hold");
	expect(actionsOf(probe, "testing")).toContain("testing:release");
	expect(actionsOf(probe, "fs")).toContain("fs:readTextFile");
	expect(actionsOf(shipped, "testing")).not.toContain("testing:hold");
	expect(actionsOf(shipped, "testing")).not.toContain("testing:release");
	expect(actionsOf(shipped, "fs")).not.toContain("fs:readTextFile");
});

test("probe windows stay below the display clamp while the shipped config keeps 900", () => {
	// The display clamps a window taller than its visible frame and the clamp varies per boot, so a
	// 900-tall probe window returns 806/811/813 CSS px and no two frames are comparable. The probe
	// alone asks for a height the display never clamps; a real user keeps 900 in the shipped config.
	for (const window of probe.windows ?? []) expect(window.height).toBeLessThanOrEqual(800);
	expect((shipped.windows ?? []).some((window) => window.height === 900)).toBe(true);
});

test("the probe and shipped configs grant no raise, in the object and in the file", async () => {
	expect(windowActions(probe)).not.toContain("window:setAlwaysOnTop");
	expect(windowActions(probe)).not.toContain("window:isAlwaysOnTop");
	expect(windowActions(shipped)).not.toContain("window:setAlwaysOnTop");
	expect(windowActions(shipped)).not.toContain("window:isAlwaysOnTop");
	const shippedText = await Bun.file(new URL("../../crust.config.ts", import.meta.url)).text();
	expect(shippedText).not.toContain("setAlwaysOnTop");
});
