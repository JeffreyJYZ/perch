// Wave 93v — one fact per field in the header. The seed fixture's model id is
// not a project label; the branch has one source; the model has one gate.
import { projectName } from "./home-groups.js";

export const NO_BRANCH = "—";
export const NO_MODEL = "No model selected — choose one in Settings.";
export const SEED_MODEL = /^seed\//;

function activeMeta(ctx) {
	const sessions = ctx?.state?.get?.("sessions") ?? [];
	const id = ctx?.state?.get?.("activeId");
	return sessions.find((session) => session?.id === id) ?? null;
}

// The backend's no-branch answer is the empty string (src/git/branch.ts:38,
// :49, :59); null and absent mean the same. Case-sensitive retired sentinels
// are kept only so an older caller cannot print the block label as data.
const RETIRED_SENTINEL = /^(?:Branch|\(no branch\))$/;

/** One neutral check for every branch surface; a real name passes verbatim. */
export function branchLabel(value) {
	const raw = typeof value === "string" ? value : "";
	return !raw || RETIRED_SENTINEL.test(raw) ? NO_BRANCH : raw;
}

/** Project label from the worktree, never from the session's model field. */
export function projectLabel(meta) {
	if (!meta) return "";
	// The worktree path is a harness detail for capture runs; the human project name
	// is the whole label, never a raw path that can carry a run id.
	return projectName(meta.worktree);
}

/** The branch chip publishes its answer here; every reader uses this one key. */
export function branchValue(ctx) {
	const shared = ctx?.state?.get?.("branch");
	if (typeof shared === "string") return branchLabel(shared);
	const meta = activeMeta(ctx);
	return branchLabel(meta?.branch || meta?.worktree?.split(/[\\/]/).pop());
}

/** Session model first, then the app's stored default. Seed ids are not models. */
export function modelValue(ctx) {
	const usable = (value) =>
		typeof value === "string" && value.trim() && !SEED_MODEL.test(value.trim()) ? value.trim() : "";
	return usable(activeMeta(ctx)?.model) || usable(ctx?.state?.get?.("settings")?.model);
}

/** Chip width in characters; kept equal to --p-model-chip-max in chrome-tokens.css. */
export const MODEL_LABEL_MAX = 24;
const QUALIFIER = /(?:[:/-](?:free|preview|latest|exp))+$/i;

/** Full model id -> short chip label. Drops the vendor path and trailing qualifiers,
    spaces hyphens into words, and ends in a real ellipsis at a word boundary. */
export function shortModelName(id, max = MODEL_LABEL_MAX) {
	const full = typeof id === "string" ? id.trim() : "";
	if (!full) return "";
	const tail = full.split("/").pop() || full;
	const base = tail.replace(QUALIFIER, "").replace(/-/g, " ");
	if (!base || base.length <= max) return base;
	const head = base.slice(0, Math.max(1, max - 1));
	const space = head.lastIndexOf(" ");
	return (space > 0 ? head.slice(0, space) : head) + "…";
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
