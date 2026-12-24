// One agent cycle over the two shipped modes. The flip is written through settings.save,
// the same store path the composer control uses, so both read one saved state. A running
// turn is never touched: the loop reads the mode again before each round's tool calls.

import type { ToolMode } from "../protocol.ts";
import { read, save, type SettingsWithFont } from "../store/settings.ts";

/** Plan is the only stored mode; build is the default and drops the key. */
export function nextMode(current: ToolMode): ToolMode {
	return current === "plan" ? "build" : "plan";
}

export function modeCycleCommand(): SettingsWithFont {
	return save({ mode: nextMode(read().mode) });
}
