// The model picker's asynchronous status rows. Each phase draws one plain row that
// is never an option, so Arrow keys, save() and favorites cannot reach it.

export const PENDING_LINE = "Loading models…";
export const EMPTY_LINE = "No models — check the provider key or base URL.";

export function statusRow(cls, text, onRetry) {
	const row = document.createElement("div");
	row.className = `pick-status ${cls}`;
	const line = document.createElement("span");
	line.className = "pick-status-text";
	line.textContent = text;
	row.append(line);
	if (onRetry) {
		// A native button keeps keyboard and screen-reader activation for free.
		const button = document.createElement("button");
		button.className = "pick-retry";
		button.type = "button";
		button.textContent = "Retry";
		button.addEventListener("click", () => onRetry());
		row.append(button);
	}
	return row;
}
