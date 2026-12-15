/**
 * Dev capture branch of the ui-state tick. A covered WKWebView is suspended by WebKit, so
 * `window.capture` answers `no png`. On the probe path only, pass crust's `ignoreOcclusion: true`
 * (stops WebKit suspending a view) plus `prime: true` (sets the composited bit on a view WebKit
 * already stopped compositing). Neither activates the app or moves a window, so focus is untouched:
 * the older `window.setAlwaysOnTop` float is gone because crust documents these two arguments as
 * sufficient for an off-Space view, and raising a window is the one thing that could take the front.
 * `prime` is harness-only: crust refuses it before sending in a shipped bundle. A shipped app never
 * gets the flag, so it can never lift itself above the user's windows.
 *
 * A capture can also answer `ok` with a one-colour PNG when WebKit never composited the view, so on
 * the probe path the PNG is decoded and its pixels are checked for content before it is written.
 */
export const IGNORE_OCCLUSION_REASON = "capture ignoreOcclusion on (probe)";
/** Shared with the cell waiter so a missing selector fails by this exact name, not a timeout. */
export const READY_MISSING = "capture failed: ready selector never appeared:";
/** A surface whose content lands on an async answer must not be shot before that draw. */
const READY_POLL_MS = 100;
/** Wall clock, not a poll count: an offscreen WebView throttles timers to about a second. */
const DEFAULT_READY_BUDGET_MS = 8000;
const NO_PNG = "capture failed: window.capture answered no png";
const sentence = (error) => (error instanceof Error ? error.message : String(error));
const hasPng = (shot) => typeof shot?.png === "string" && shot.png.length > 0;

export function contentOf(pixels, width, height) {
	const colourSet = new Set();
	let differing = 0;
	const count = Math.floor((pixels?.length ?? 0) / 4);
	if (count === 0) return { colours: 0, differing: 0 };
	const firstR = pixels[0];
	const firstG = pixels[1];
	const firstB = pixels[2];
	const firstA = pixels[3];
	for (let i = 0; i < count; i += 1) {
		const off = i * 4;
		const r = pixels[off];
		const g = pixels[off + 1];
		const b = pixels[off + 2];
		const a = pixels[off + 3];
		colourSet.add(`${r},${g},${b},${a}`);
		if (i > 0 && (r !== firstR || g !== firstG || b !== firstB || a !== firstA)) {
			differing += 1;
		}
	}
	return { colours: colourSet.size, differing };
}

async function defaultDecode(png) {
	if (typeof createImageBitmap !== "function" || typeof OffscreenCanvas !== "function") {
		return null;
	}
	const bytes = Uint8Array.from(atob(png), (c) => c.charCodeAt(0));
	const blob = new Blob([bytes], { type: "image/png" });
	const bitmap = await createImageBitmap(blob);
	try {
		const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
		const ctx = canvas.getContext("2d");
		ctx.drawImage(bitmap, 0, 0);
		const data = ctx.getImageData(0, 0, bitmap.width, bitmap.height);
		return { pixels: data.data, width: bitmap.width, height: bitmap.height };
	} finally {
		bitmap.close?.();
	}
}

export function createCaptureAction({
	crust,
	ownLabel,
	logLine,
	warn,
	decode,
	doc = globalThis.document,
	sleep = (ms) => new Promise((r) => setTimeout(r, ms)),
	now = () => Date.now(),
} = {}) {
	const decodeFn = typeof decode === "function" ? decode : defaultDecode;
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
		// A declared selector gates the shot on the async content actually being in the page.
		// Without it a review frame could omit the pane's last-painted close glyph.
		const ready = typeof args?.ready === "string" ? args.ready : "";
		if (ready) {
			let found = doc?.querySelector?.(ready) ?? null;
			// Only a declared per-surface budget extends this wait; every other surface keeps 8s.
			const budget =
				typeof args?.readyBudgetMs === "number" &&
				Number.isFinite(args.readyBudgetMs) &&
				args.readyBudgetMs > 0
					? args.readyBudgetMs
					: DEFAULT_READY_BUDGET_MS;
			const deadline = now() + budget;
			while (!found && now() < deadline) {
				await sleep(READY_POLL_MS);
				found = doc?.querySelector?.(ready) ?? null;
			}
			if (!found) {
				// A declared selector that never lands is a failure, not a licence to shoot
				// whatever the pane happens to hold. The cell waiter reads this same name and
				// stops at once rather than waiting out its frame budget.
				await logLine("warn", `${READY_MISSING} ${ready}`);
				return;
			}
			await sleep(0); // one turn for the just-drawn content to paint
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
			// Probe-only content check: a flat picture means WebKit never composited the view.
			if (probe) {
				let decoded = null;
				try {
					decoded = await decodeFn(shot.png);
				} catch (error) {
					await logLine("warn", `capture failed: decode failed: ${sentence(error)}`);
					return;
				}
				if (decoded) {
					const { colours, differing } = contentOf(decoded.pixels, decoded.width, decoded.height);
					if (colours < 2) {
						// One retry with the same prime arguments: a second prime can wake the view.
						shot = await crust.invoke("window", "capture", captureArgs);
						if (!hasPng(shot)) {
							await logLine("warn", NO_PNG);
							return;
						}
						let decoded2 = null;
						try {
							decoded2 = await decodeFn(shot.png);
						} catch (error) {
							await logLine("warn", `capture failed: decode failed: ${sentence(error)}`);
							return;
						}
						if (decoded2) {
							const second = contentOf(decoded2.pixels, decoded2.width, decoded2.height);
							if (second.colours < 2) {
								await logLine("warn", `capture failed: flat picture (${second.colours} colours, ${second.differing} differing pixels)`);
								return;
							}
						}
					}
				}
			}
			stage = "fs.writeBinary";
			await crust.invoke("fs", "writeBinary", { path, bytes: { __crustBytes: shot.png } });
			await logLine("info", `capture wrote ${path}`);
		} catch (error) {
			await logLine("warn", `capture failed: ${stage} refused: ${sentence(error)}`);
		}
	};
}