// One callout for a fixable setup gap, mounted in the dock and on the welcome
// step. Amber warning, neutral words, one plain action: the reader can fix it.
export const SETUP_SEVERITY = "warning";
export const SETUP_ACTION = "Open settings";
export const SETUP_CLASS = "setup-notice";

/**
 * Build the shared callout. Children keep the dock's class names so the one
 * stylesheet paints both mounts; callers add their own mount class to the box.
 * No action button when `onAction` is absent: the welcome owns the only one.
 */
export function createSetupNotice(notice, { onAction } = {}) {
	const box = document.createElement("div");
	box.className = SETUP_CLASS;
	box.setAttribute("data-severity", SETUP_SEVERITY);
	box.setAttribute("role", "status");

	const title = document.createElement("span");
	title.className = "notice-title";
	title.textContent = String(notice?.title ?? "Couldn't finish that request");
	const reason = document.createElement("span");
	reason.className = "notice-reason";
	reason.textContent = String(notice?.reason ?? "");
	box.append(title, reason);

	let action = null;
	if (typeof onAction === "function") {
		action = document.createElement("button");
		action.type = "button";
		action.className = "notice-action";
		action.textContent = SETUP_ACTION;
		action.addEventListener("click", onAction);
		box.append(action);
	}
	return { box, title, reason, action };
}
