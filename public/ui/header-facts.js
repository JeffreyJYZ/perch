// Wave 93v — one fact per field in the header. The seed fixture's model id is
// not a project label; the branch has one source; the model has one gate.
import { projectName } from "./home-groups.js";

export const NO_BRANCH = "Branch";
export const NO_MODEL = "No model selected — choose one in Settings.";
export const SEED_MODEL = /^seed\//;

function activeMeta(ctx) {
	const sessions = ctx?.state?.get?.("sessions") ?? [];
	const id = ctx?.state?.get?.("activeId");
	return sessions.find((session) => session?.id === id) ?? null;
}

/** Project label from the worktree, never from the session's model field. */
export function projectLabel(meta) {
	if (!meta) return "";
	const name = projectName(meta.worktree);
	return [name, meta.worktree].filter(Boolean).join(" · ");
}

/** The branch chip publishes its answer here; every reader uses this one key. */
export function branchValue(ctx) {
	const shared = ctx?.state?.get?.("branch");
	if (typeof shared === "string") return shared || NO_BRANCH;
	const meta = activeMeta(ctx);
	return meta?.branch || meta?.worktree?.split(/[\\/]/).pop() || NO_BRANCH;
}

/** Session model first, then the app's stored default. Seed ids are not models. */
export function modelValue(ctx) {
	const usable = (value) =>
		typeof value === "string" && value.trim() && !SEED_MODEL.test(value.trim()) ? value.trim() : "";
	return usable(activeMeta(ctx)?.model) || usable(ctx?.state?.get?.("settings")?.model);
}

/** Two quiet spans: the project reads first, the path is secondary. */
export function drawMeta(node, meta) {
	if (!node) return;
	const label = projectLabel(meta);
	if (!label || !node.replaceChildren) {
		node.textContent = label;
		return;
	}
	const project = document.createElement("span");
	project.className = "meta-project";
	project.textContent = projectName(meta.worktree);
	const separator = document.createElement("span");
	separator.className = "meta-separator";
	separator.textContent = " · ";
	const path = document.createElement("span");
	path.className = "meta-path";
	path.textContent = meta.worktree || "";
	node.replaceChildren(project, separator, path);
	// The minimal test DOM does not derive textContent from children; the browser does.
	if (!node.textContent) node.textContent = label;
}
