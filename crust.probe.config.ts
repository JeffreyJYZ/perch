// Probe-only config: the same app, but the process is never activated. `testing.activation: "none"`
// is crust 0.2.9's own policy, so a capture run leaves the frontmost app unchanged; page-level testing
// and `window.capture` need no activation. Daily development keeps crust.config.ts.
import base from "./crust.config.ts";

export default {
	...base,
	testing: { activation: "none" as const },
};
