import { expect, test } from "bun:test";
import probe from "../../crust.probe.config.ts";
import shipped from "../../crust.config.ts";

type Config = {
	security: {
		capabilities: Array<{ name: string; actions?: string[] }>;
		grants: Record<string, string[]>;
	};
	testing?: { activation?: string; space?: string };
};

const windowActions = (config: Config) =>
	config.security.capabilities.find((capability) => capability.name === "window")?.actions ?? [];

test("the probe config grants the raise and its readback to the main window", () => {
	expect(windowActions(probe)).toContain("window:setAlwaysOnTop");
	expect(windowActions(probe)).toContain("window:isAlwaysOnTop");
	expect(probe.security.grants.main).toContain("window");
	expect(probe.testing?.activation).toBe("none");
	// `testing.space: "own"` is what lets the probe measure while the owner works.
	expect(probe.testing?.space).toBe("own");
	// Every shipped action stays granted; the probe only adds the two raise verbs.
	for (const action of windowActions(shipped)) expect(windowActions(probe)).toContain(action);
});

test("the shipped config grants no raise, in the object and in the file", async () => {
	expect(windowActions(shipped)).not.toContain("window:setAlwaysOnTop");
	expect(windowActions(shipped)).not.toContain("window:isAlwaysOnTop");
	const text = await Bun.file(new URL("../../crust.config.ts", import.meta.url)).text();
	expect(text).not.toContain("setAlwaysOnTop");
});
