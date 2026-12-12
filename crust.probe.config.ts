// Probe-only config: the same app, but the process is never activated and every window lands on a
// Space no display shows. `testing.activation: "none"` is the documented alias for `never`, so the
// launch sends no activation selector, and `testing.space: "own"` keeps a non-current WKWebView
// compositing and capturable. Both are crust policies; page-level testing and `window.capture` need
// neither an activation nor the current Space. Daily development keeps crust.config.ts.
//
// The capture seam passes `ignoreOcclusion` and `prime` on a probe capture, which crust documents as
// sufficient for an off-Space view and as never activating or moving a window. No raise is granted
// here: an earlier build floated the window with `window:setAlwaysOnTop`, and raising a window is
// exactly the call that can take the front, so the grant is gone with the workaround.
//
// `testing.hold {label}` keeps WebKit's occlusion disable and AppKit's composited bit up until
// `testing.release`; the browser dock's second WKWebView has never drawn, so the native path holds it
// before the window photograph. `fs:readTextFile` is the release signal that path writes after the
// PNG. Both grants are probe-only: the shipped config keeps `testing:["testing:click"]` and
// writes-only fs.
import base from "./crust.base.config.ts";

const HOLD_ACTIONS = ["testing:hold", "testing:release"];
const READ_ACTION = "fs:readTextFile";
const BROWSER_CAPTURE = "browser:capture";
const BROWSER_TOGGLE = "browser:toggle";

const EXTEND: Record<string, string[]> = {
	testing: HOLD_ACTIONS,
	fs: [READ_ACTION],
	browser: [BROWSER_CAPTURE, BROWSER_TOGGLE],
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

// The display clamps a window taller than its visible frame, and the clamp varies per boot, so a
// 900-tall probe window returns 806/811/813 CSS px and no two frames are comparable. The docs say
// width/height are content points (a 900x640 window at scale 2 returns 1800x1280), so the app is
// right to ask for 900; the probe alone asks for a height the display never clamps. Every other
// window key stays, and a base minimum taller than 780 is clamped down so the override can take.
const windows = base.windows.map((window) => ({
	...window,
	width: 1440,
	height: 780,
	minHeight:
		typeof window.minHeight === "number"
			? Math.min(window.minHeight, 780)
			: window.minHeight,
}));

export default {
	...base,
	windows,
	testing: {
		activation: "none" as const,
		space: "own" as const,
	},
	security: { ...base.security, capabilities },
};