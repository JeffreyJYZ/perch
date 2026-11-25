/**
 * Dev-only first-paint probe. The blocking theme script sets `data-boot-frame` to
 * `<delay>|<absolute path>`; a built bundle never sets it, so this module is inert in
 * every shipped app. One frame per launch, captured from the webview itself — no OS
 * input, no focus, no display grab. The PNG is written through the same bridge the
 * normal capture seam uses.
 */

const spec = document.documentElement.dataset.bootFrame;

function report(crust, level, message) {
	return crust.invoke("logging", "write", { level, message }).catch(() => {});
}

async function frame(delay, path) {
	const crust = globalThis.window?.crust;
	if (!crust) return;
	await crust.ready;
	const readyAt = Date.now();
	// Zero is a microtask: it samples the document before the app module mounts.
	if (delay === 0) await Promise.resolve();
	else await new Promise((resolve) => setTimeout(resolve, delay));
	const askedAt = Date.now();
	const perfAt = Math.round(performance.now());
	const label = await crust.invoke("window", "label");
	const name = typeof label === "string" ? label : label?.label;
	if (!name) {
		await report(crust, "warn", "boot frame: no window label");
		return;
	}
	let shot;
	try {
		shot = await crust.invoke("window", "capture", { label: name });
	} catch (error) {
		await report(crust, "warn", `boot frame: capture refused ${String(error)}`);
		return;
	}
	const png = shot?.png;
	if (typeof png !== "string" || !png) {
		await report(crust, "warn", "boot frame: capture answered no png");
		return;
	}
	try {
		await crust.invoke("fs", "writeBinary", { path, bytes: { __crustBytes: png } });
	} catch (error) {
		await report(crust, "warn", `boot frame: write refused ${String(error)}`);
		return;
	}
	await report(
		crust,
		"info",
		`boot frame ${delay} path ${path} ready ${readyAt} asked ${askedAt} perf ${perfAt}`,
	);
}

if (spec) {
	const [delayText, ...rest] = spec.split("|");
	const delay = Number(delayText);
	const path = rest.join("|");
	if (!Number.isInteger(delay) || delay < 0 || delay > 5000 || !path.startsWith("/")) {
		console.warn("boot frame: refused malformed spec");
	} else {
		void frame(delay, path).catch((error) => console.warn(`boot frame: ${String(error)}`));
	}
}
