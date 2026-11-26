/**
 * Dev capture branch of the ui-state tick. A covered WKWebView is suspended by WebKit, so
 * `window.capture` answers `no png`. On the probe path only, float the window first and pass
 * crust's `ignoreOcclusion: true` (stops WebKit suspending a view) plus `prime: true` (sets the
 * composited bit on a view WebKit already stopped compositing). Neither activates the app, so
 * focus is untouched. `prime` is harness-only: crust refuses it before sending in a shipped
 * bundle. The raise is cleared after the PNG is written (and on every failure ending). A shipped
 * app never gets the flag, so it can never lift itself above the user's windows.
 */
export const RAISE_REASON = "capture raised for occluded window";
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
		let raised = false;
		let stage = "window.capture";
		try {
			if (probe) {
				stage = "setAlwaysOnTop";
				await crust.invoke("window", "setAlwaysOnTop", { label, value: true });
				raised = true;
				await logLine("info", IGNORE_OCCLUSION_REASON);
			}
			stage = "window.capture";
			let shot = await crust.invoke("window", "capture", captureArgs);
			if (probe && !hasPng(shot)) {
				await logLine("info", RAISE_REASON);
				// Re-apply the raise before the one retry; a covered window can suspend again.
				stage = "setAlwaysOnTop";
				await crust.invoke("window", "setAlwaysOnTop", { label, value: true });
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
		} finally {
			if (raised) {
				try {
					await crust.invoke("window", "setAlwaysOnTop", { label, value: false });
				} catch (error) {
					await logLine("warn", `capture failed: setAlwaysOnTop clear refused: ${sentence(error)}`);
				}
			}
		}
	};
}
