// Probe-only config: the same app, but the process is never activated. `testing.activation: "none"`
// is crust 0.2.9's own policy, so a capture run leaves the frontmost app unchanged; page-level testing
// and `window.capture` need no activation. Daily development keeps crust.config.ts.
//
// A covered WKWebView is suspended, so the capture seam floats the window with
// `window:setAlwaysOnTop` before `window.capture` and clears it after the PNG is written. That grant
// lives here only: a shipped app raising itself above the user's windows is a defect.
import base from "./crust.config.ts";

const RAISE_ACTIONS = ["window:setAlwaysOnTop", "window:isAlwaysOnTop"];

const capabilities = base.security.capabilities.map((capability) =>
	capability.name === "window"
		? { ...capability, actions: [...capability.actions, ...RAISE_ACTIONS] }
		: capability,
);

if (!capabilities.some((capability) => capability.name === "window")) {
	throw new Error("crust.probe.config.ts: base has no window capability to extend");
}

export default {
	...base,
	testing: { activation: "none" as const },
	security: { ...base.security, capabilities },
};
