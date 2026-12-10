// Probe-only config: the same app, but the process is never activated and every window lands on a
// Space no display shows. `testing.activation: "none"` leaves the frontmost app unchanged, and
// `testing.space: "own"` keeps the webview compositing while the owner switches apps, so a capture
// run measures a real page instead of timing out on a covered window. Both are crust policies;
// page-level testing and `window.capture` need neither an activation nor the current Space. Daily
// development keeps crust.config.ts.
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
	testing: { activation: "none" as const, space: "own" as const },
	security: { ...base.security, capabilities },
};
