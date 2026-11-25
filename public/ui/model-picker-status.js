// The model picker's asynchronous status rows. Each phase draws one plain row that
// is never an option, so Arrow keys, save() and favorites cannot reach it.

export const PENDING_LINE = "Loading models…";
export const EMPTY_LINE = "No models — check the provider key or base URL.";

function text(tag, cls, value) {
	const node = document.createElement(tag);
	node.className = cls;
	node.textContent = value;
	return node;
}

/** The designed refusal: title, the backend's reason, Settings, then a text Retry. */
export function noticeRow(sentence, onOpen, onRetry) {
	const reason = String(sentence ?? "").replace(/^model\.list refused:\s*/, "");
	let title = "Models unavailable";
	if (/provider key/i.test(reason)) title = "No provider key";
	else if (/base url/i.test(reason)) title = "No provider URL";
	const copy = document.createElement("div");
	copy.className = "pick-notice-copy";
	copy.append(text("span", "pick-notice-title", title), text("span", "pick-notice-reason", reason));
	const actions = document.createElement("div");
	actions.className = "pick-notice-actions";
	if (onOpen) {
		const open = text("button", "pick-notice-action", "Open Settings");
		open.type = "button";
		open.addEventListener("click", () => onOpen());
		actions.append(open);
	}
	if (onRetry) {
		const retry = text("button", "pick-retry", "Retry");
		retry.type = "button";
		retry.addEventListener("click", () => onRetry());
		actions.append(retry);
	}
	const row = document.createElement("div");
	row.className = "pick-notice";
	row.append(copy, actions);
	return row;
}

export function statusRow(cls, textValue, onRetry) {
	const row = document.createElement("div");
	row.className = `pick-status ${cls}`;
	row.append(text("span", "pick-status-text", textValue));
	if (onRetry) {
		// A native button keeps keyboard and screen-reader activation for free.
		const button = text("button", "pick-retry", "Retry");
		button.type = "button";
		button.addEventListener("click", () => onRetry());
		row.append(button);
	}
	return row;
}
