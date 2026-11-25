// Boot failures are swallowed by app.js's catch so the page still renders a note.
// Offscreen captures need the real sentence and stack in the host log; this is the
// one page-side sink that writes them there. No console echo, no DOM change.
export function reportError(error) {
	const message = `page.error boot ${String(error?.stack ?? error?.message ?? error)}`;
	const invoke = globalThis.window?.crust?.invoke;
	if (typeof invoke !== "function") return;
	void Promise.resolve(invoke("logging", "write", { level: "error", message })).catch(() => {});
}
