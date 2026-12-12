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
//
// The native surfaces need one more probe lever. `testing.hold {label}` keeps WebKit's occlusion
// disable and AppKit's composited bit up until `testing.release`, which is what wakes the browser
// dock's second WKWebView: a bare `testing.space: "own"` keeps the app's own webview painting, but
// the dock view has never drawn, so `screencapture -l` photographs the page behind an empty hole.
// `fs:readTextFile` is the release signal the native path writes after the PNG, and both grants are
// probe-only: the shipped config keeps `testing:["testing:click"]` and writes-only fs.
import base from "./crust.base.config.ts";

const RAISE_ACTIONS = ["window:setAlwaysOnTop", "window:isAlwaysOnTop"];
const HOLD_ACTIONS = ["testing:hold", "testing:release"];
const READ_ACTION = "fs:readTextFile";

const EXTEND: Record<string, string[]> = {
	window: RAISE_ACTIONS,
	testing: HOLD_ACTIONS,
	fs: [READ_ACTION],
};

const capabilities = base.security.capabilities.map((capability) =>
	capability.name in EXTEND
		? { ...capability, actions: [...capability.actions, ...EXTEND[capability.name]!] }
		: capability,
);

for (const name of Object.keys(EXTEND)) {
	if (!capabilities.some((capability) => capability.name === name)) {
		throw new Error(`crust.probe.config.ts: base has no ${name} capability to extend`);
	}
}

export default {
	...base,
	testing: {
		activation: "none" as const,
		space: process.env.PERCH_PROBE_SPACE === "off" ? undefined : ("own" as const),
	},
	security: { ...base.security, capabilities },
};
