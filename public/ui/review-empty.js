// One designed empty state for the review dock: a single line of copy and one
// action. The pane owns the copy and the bridge call; this module owns the shape.
export const EMPTY_ACTION = "Open a session";

export function drawEmpty(doc, list, cls, text, onOpen) {
	const line = doc.createElement("p");
	line.className = cls;
	line.textContent = String(text ?? "");
	const action = doc.createElement("button");
	action.type = "button";
	action.className = "rp-empty-action";
	action.textContent = EMPTY_ACTION;
	action.addEventListener?.("click", () => {
		void Promise.resolve(onOpen?.()).catch(() => {});
	});
	list.replaceChildren(line, action);
	return { line, action };
}
