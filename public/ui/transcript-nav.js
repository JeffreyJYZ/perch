// Message-boundary navigation for the transcript viewport. Scroll only: this
// module never calls focus(), so the composer keeps the caret. Split from
// transcript.js to keep that file under the 200-line cap.

export const CONTEXT = 16; // px of context kept above the landed item
export const FLASH_MS = 1500;
const timers = new WeakMap();

function itemsOf(root) {
	// A real element's children is an HTMLCollection with no filter method.
	return [...(root?.children ?? [])].filter((node) =>
		String(node.className ?? "").split(/\s+/).includes("tr-item"),
	);
}

function flash(node) {
	clearTimeout(timers.get(node));
	node.classList?.add?.("is-flash");
	timers.set(
		node,
		setTimeout(() => {
			node.classList?.remove?.("is-flash");
			timers.delete(node);
		}, FLASH_MS),
	);
}

/**
 * Move to the previous (-1) or next (+1) `.tr-item` boundary. No wrap: at the
 * first or last item nothing moves and no class is added. Returns the landed
 * item, or null when the press does nothing.
 */
export function move(root, step) {
	const items = itemsOf(root);
	if (!items.length || typeof root?.scrollTop !== "number") return null;
	// The landing offset is item.offsetTop - CONTEXT, so adding CONTEXT back
	// finds the item we are currently on, whether we arrived by scroll or by key.
	const top = root.scrollTop + CONTEXT;
	let at = -1;
	for (let i = 0; i < items.length; i++) {
		const offset = Number(items[i].offsetTop) || 0;
		if (offset > top) break;
		at = i;
	}
	if (step < 0 && at < 0) return null;
	const target = at + step;
	if (target < 0 || target >= items.length) return null;
	const offset = Number(items[target].offsetTop) || 0;
	root.scrollTop = Math.max(0, offset - CONTEXT);
	flash(items[target]);
	return items[target];
}
