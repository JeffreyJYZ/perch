// Pure mount DOM for the right-hand review pane: the stylesheet link and the
// reversible transcript wrap. No bridge calls and no session lifecycle here.
import { ensureReviewStyles } from "./review-skin.js";

const linked = new WeakSet();

export function linkStyles(doc) {
	if (!doc?.head || linked.has(doc)) return;
	linked.add(doc);
	const link = doc.createElement("link");
	link.setAttribute("rel", "stylesheet");
	link.setAttribute("href", "/ui/review-pane.css");
	doc.head.appendChild(link);
	// The wave 93i/109 sheet loads second, so its token values override the old
	// review-pane.css rules without editing that tracked sheet.
	ensureReviewStyles(doc);
}

/** Move the transcript into a new flex row and put the pane beside it. Reversible. */
export function wrapTranscript(doc, host) {
	const transcript = doc.getElementById?.("transcript");
	const parent = transcript?.parentNode ?? transcript?.parent;
	if (!parent) {
		if (typeof doc.body?.append === "function") doc.body.append(host);
		else doc.body?.appendChild?.(host);
		return { restore: () => host.remove?.() };
	}
	const row = doc.createElement("div");
	row.className = "review-row";
	parent.insertBefore(row, transcript);
	row.appendChild(transcript);
	row.appendChild(host);
	return {
		restore() {
			parent.insertBefore(transcript, row);
			row.remove?.();
		},
	};
}
