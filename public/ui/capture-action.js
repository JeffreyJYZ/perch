/**
 * Dev capture branch of the ui-state tick. A covered WKWebView is suspended by WebKit, so
 * `window.capture` answers `no png`. On the probe path only, pass crust's `ignoreOcclusion: true`
 * (stops WebKit suspending a view) plus `prime: true` (sets the composited bit on a view WebKit
 * already stopped compositing). Neither activates the app or moves a window, so focus is untouched:
 * the older `window.setAlwaysOnTop` float is gone because crust documents these two arguments as
 * sufficient for an off-Space view, and raising a window is the one thing that could take the front.
 * `prime` is harness-only: crust refuses it before sending in a shipped bundle. A shipped app never
 * gets the flag, so it can never lift itself above the user's windows.
 */
export const IGNORE_OCCLUSION_REASON = "capture ignoreOcclusion on (probe)";
const NO_PNG = "capture failed: window.capture answered no png";
const sentence = (error) => (error instanceof Error ? error.message : String(error));
const hasPng = (shot) => typeof shot?.png === "string" && shot.png.length > 0;

export function createCaptureAction({ crust, ownLabel, logLine, warn }) {
	return async function captureAction(args) {
		if (typeof crust?.invoke !== "function") {
			// Nothing can reach the host log without the bridge; the console line is all that is left.
			warn("capture failed: no crust bridge");
			return;
		}
		const path = typeof args?.path === "string" ? args.path : "";
		if (!path) {
			await logLine("warn", "capture failed: no path");
			return;
		}
		const label = await ownLabel();
		if (!label) {
			await logLine("warn", "capture failed: no window label");
			return;
		}
		// The backend sets this only when a capture env is present and no bundle marker exists.
		const probe = args?.probe === true;
		// Both opt-ins are per-call arguments. Only a dev probe carries them; an ordinary capture
		// keeps the bare `{ label }` shape and WebKit's default behaviour.
		const captureArgs = probe ? { label, ignoreOcclusion: true, prime: true } : { label };
		let stage = "window.capture";
		try {
			if (probe) await logLine("info", IGNORE_OCCLUSION_REASON);
			let shot = await crust.invoke("window", "capture", captureArgs);
			if (probe && !hasPng(shot)) {
				// One retry on the same arguments: `prime` is what wakes a view WebKit stopped
				// compositing, and a repeat cannot raise anything.
				stage = "window.capture";
				shot = await crust.invoke("window", "capture", captureArgs);
			}
			if (!hasPng(shot)) {
				await logLine("warn", NO_PNG);
				return;
			}
			stage = "fs.writeBinary";
			await crust.invoke("fs", "writeBinary", { path, bytes: { __crustBytes: shot.png } });
			await logLine("info", `capture wrote ${path}`);
		} catch (error) {
			await logLine("warn", `capture failed: ${stage} refused: ${sentence(error)}`);
		}
	};
}