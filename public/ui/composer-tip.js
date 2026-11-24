// A shortcut hint, once. It is not in the bar: a first send reveals it below the
// composer and a CSS animation fades it. The seen flag survives a reload.

const KEY = "perch-crust:composer-tip";
export const TIP = "⌘K commands · ⌘. switches Build / Plan";

function seen() {
	try {
		return globalThis.sessionStorage?.getItem?.(KEY) === "1";
	} catch {
		return false;
	}
}

function remember() {
	try {
		globalThis.sessionStorage?.setItem?.(KEY, "1");
	} catch {
		// Storage is a convenience; the module flag still holds for this page.
	}
}

export function mount(tip) {
	let shown = seen();
	function once() {
		if (shown || !tip) return;
		shown = true;
		remember();
		tip.textContent = TIP;
		tip.hidden = false;
	}
	return { once, shown: () => shown, text: TIP };
}
