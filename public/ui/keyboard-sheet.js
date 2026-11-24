// Two keyboard-only gaps the walkthrough exposed. A read-only keyboard sheet, not
// a restyle: the model chip was a span with a focus-ring rule but no tab stop, and
// transcript rows were never focusable, so their :focus-within actions were unreachable.
// No command, theme, composer or palette module is edited here.

const ROW_SELECTOR = ".tr-item";

/** Focusable rows make the scoped actions reachable; one pass per render batch. */
function markRows(root, seen) {
	if (!root?.querySelectorAll) return;
	for (const row of root.querySelectorAll(ROW_SELECTOR)) {
		if (seen.has(row)) continue;
		seen.add(row);
		if (row.hasAttribute("tabindex")) continue;
		row.setAttribute("tabindex", "0");
		row.setAttribute("aria-label", "Message row — Tab reaches its actions");
	}
}

/**
 * Mount the sheet on the real page. `ctx.command` is the same router a palette row
 * uses, so Enter on the chip opens exactly the picker the Model action opens.
 */
export function mountKeyboardSheet(ctx, chip = globalThis.document?.getElementById?.("composer-model")) {
	const seen = new WeakSet();
	const transcript = globalThis.document?.getElementById?.("transcript");
	markRows(transcript, seen);
	if (typeof MutationObserver === "function" && transcript) {
		const observer = new MutationObserver(() => markRows(transcript, seen));
		observer.observe(transcript, { childList: true, subtree: true });
	}
	if (!chip) return () => {};
	// The model is a real button now. status.js names it with the full model id;
	// only a legacy span needs a tab stop and an action name added here.
	const isButton = chip.tagName === "BUTTON";
	if (!isButton) {
		chip.setAttribute("tabindex", "0");
		chip.setAttribute("role", "button");
	}
	if (!chip.getAttribute("aria-label")) chip.setAttribute("aria-label", "Choose model");
	if (!chip.title) chip.title = "Choose model";
	const open = () => void ctx?.command?.("model.pick");
	const onKey = (event) => {
		if (event.key !== "Enter" && event.key !== " ") return;
		event.preventDefault?.();
		open();
	};
	if (isButton) chip.addEventListener("click", open);
	else chip.addEventListener("keydown", onKey);
	return () => {
		if (isButton) chip.removeEventListener?.("click", open);
		else chip.removeEventListener?.("keydown", onKey);
	};
}
