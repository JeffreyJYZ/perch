// Wave 93p — transcript scroll ownership: open at the first row, and only pin
// to the tail once the reader has actually been there. Split from transcript.js
// to keep that file inside the 200-line cap.
import { move } from "./transcript-nav.js";
import { followOnShow } from "./transcript-pin.js";

export const JUMP_LABEL = "Jump to latest";
const TAIL_EPSILON = 2; // px; inside this the view counts as following the tail

/** The follow control lives in a zero-height sticky anchor, out of the item flow. */
export function createScroller(root, readState) {
	const anchor = document.createElement("div");
	anchor.className = "tr-follow-anchor";
	const button = document.createElement("button");
	button.type = "button";
	button.className = "tr-follow";
	button.setAttribute("aria-label", JUMP_LABEL);
	button.textContent = JUMP_LABEL;
	button.hidden = true;
	anchor.appendChild(button);
	root.appendChild(anchor);

	let following = true;
	let openAtTop = false;

	function toTail() {
		if (typeof root.scrollHeight === "number") root.scrollTop = root.scrollHeight;
	}
	function sync() {
		const height = typeof root.scrollHeight === "number" ? root.scrollHeight : 0;
		const view = typeof root.clientHeight === "number" ? root.clientHeight : 0;
		// A view with no measurable scroll range cannot be "pinned to the tail".
		// Inferring that while the opening session's rows are still empty flips
		// following on, and the first render then yanks the reader to the bottom.
		if (openAtTop || view <= 0 || height <= view) {
			button.hidden = true;
			return;
		}
		const top = typeof root.scrollTop === "number" ? root.scrollTop : 0;
		const gap = Math.max(0, height - view - top);
		if (gap <= TAIL_EPSILON) following = true;
		else if (gap > view) following = false;
		button.hidden = readState().turn !== "running" || following || gap <= view;
		if (typeof root.scrollTop === "number") root.classList.toggle("is-scrolled", top > 2);
		if (following) toTail();
	}
	root.addEventListener("scroll", sync);
	button.addEventListener("click", () => {
		following = true;
		toTail();
		sync();
		root.focus?.(); // the button hides; move focus back to the scroll region
	});
	followOnShow(root, () => following, () => { toTail(); sync(); });

	return {
		anchor,
		button,
		sync,
		following: () => following,
		stepMessage(direction) { if (move(root, direction)) following = false; },
		markOpenAtTop() { openAtTop = true; following = false; },
		settleOpen() {
			if (openAtTop) {
				openAtTop = false;
				following = false;
				root.scrollTop = 0;
			}
			sync();
		},
	};
}
