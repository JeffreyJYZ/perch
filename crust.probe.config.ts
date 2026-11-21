// Probe-only config: the same app, but a window that never brings the process forward. Used by
// verification runs (`crust dev --config crust.probe.config.ts`) so a capture cannot steal focus
// from whatever the person is doing. Daily development keeps crust.config.ts.
import base from "./crust.config.ts";

export default {
	...base,
	app: { ...base.app, activate: "never" },
};
