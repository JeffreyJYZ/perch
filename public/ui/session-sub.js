// Secondary line for rail session rows: project plus relative time. Reuses the
// picker's relative-time helper so the two surfaces never disagree on wording.
import { relativeTime } from "./project-picker.js";

export function sessionSub(session, now = Date.now()) {
	const project = String(session?.worktree ?? "").split(/[\\/]/).filter(Boolean).pop() ?? "";
	const at = Number(session?.updatedAt ?? session?.createdAt ?? 0);
	const time = at > 0 ? relativeTime(at, now) : "";
	return [project, time].filter(Boolean).join(" · ");
}

/** Wrap the unchanged title button with its secondary line. */
export function sessionLabel(select, session) {
	const label = document.createElement("span");
	label.className = "session-label";
	const sub = document.createElement("span");
	sub.className = "session-sub";
	sub.textContent = sessionSub(session);
	label.append(select, sub);
	return label;
}
