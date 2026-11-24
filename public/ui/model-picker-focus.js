// Where the picker hands focus back. The control that opened it owns the return, so a
// chip that was focused stays focused; only a vanished opener falls back to the model
// control, then the composer. Kept apart from the picker so both files stay under cap.

export function createFocusReturn(doc = globalThis.document) {
	let opener = null;
	return {
		capture() {
			opener = doc?.activeElement ?? null;
		},
		restore() {
			const target = opener;
			opener = null;
			const live = target && target !== doc?.body && typeof target.focus === "function";
			const fallback = doc?.getElementById?.("composer-model") ?? doc?.getElementById?.("prompt");
			(live ? target : fallback)?.focus?.();
		},
	};
}
