// The welcome step rows as real state: a step the app can prove is satisfied
// shows its value and takes the app's one done treatment (`is-done`), never a
// second one. Step 03 is advice about the composer and has no provable state.
import { shortModelName } from "./header-facts.js";
import { projectName } from "./home-groups.js";
import { SETUP_ACTION } from "./setup-notice.js";

/** Step 01's value: the current project's own name, else "" while none is chosen. */
export function projectStepValue(project) {
	const path = typeof project === "string" ? project.trim() : "";
	return path ? projectName(path) : "";
}

/** Step 02's value: the configured model's short name, else "" while none is set. */
export function modelStepValue(settings) {
	const model = typeof settings?.model === "string" ? settings.model : "";
	return shortModelName(model);
}

/**
 * A project is current only when the panel was opened in exactly one folder, or
 * when the only path it would start is the launch folder. Nothing else is claimed.
 */
export function currentProject(folder, entries = []) {
	const paths = (Array.isArray(entries) ? entries : [])
		.map((entry) => (typeof entry?.worktree === "string" ? entry.worktree.trim() : ""))
		.filter(Boolean);
	const launch = typeof folder === "string" ? folder.trim() : "";
	if (!paths.length) return launch;
	return launch && paths.every((path) => path === launch) ? launch : "";
}

/** The copy, once: number, heading and each step's own status, in this order.
    A status states the step's condition and never its destination: the primary
    button is the one control that goes to Settings. Neutral by design, because a
    missing key is not this row's to explain, the refusal notice on this step
    carries the real reason from the backend. */
export const STEPS = [
	["01", "Choose a project", "Set where this session runs"],
	["02", "Pick a model", "No model selected"],
	["03", "Send a prompt", "Type below and press Enter"],
];

/**
 * The one place step state and the primary action are decided, so a satisfied
 * model step can never leave the action pointing back at Settings. Step 02 counts
 * as satisfied only with a model AND a stored key: the picker cannot even list
 * models without one, and the action may only point at Settings while that is
 * true of step 02. A missing key is the refusal notice's to state on this row,
 * so the hint never repeats it and never names a destination.
 */
export function stepRows({ project = "", settings = null } = {}) {
	// A value replaces the instruction only where the app can prove it.
	const values = [projectStepValue(project), modelStepValue(settings), ""];
	const modelReady = Boolean(values[1]) && hasStoredKey(settings);
	const done = [Boolean(values[0]), modelReady, false];
	return STEPS.map(([index, heading, hint], at) => {
		const value = values[at];
		return { index, heading, hint: value || hint, done: done[at] };
	});
}

/**
 * One read of key state for every consumer. `settings === null` is the real boot
 * state before settings.get resolves: unknown counts as no key. A resolved
 * settings object without an explicit `false` keeps its existing "keyed" reading.
 */
export function hasStoredKey(settings) {
	return settings != null && settings.keyStored !== false;
}

/**
 * The one place the primary action's two halves are decided. Label and command
 * come from the same read of the same state, so a button can never say one thing
 * and dispatch another. A done step 02 always starts a session; otherwise the
 * only honest destination is Settings, including while settings are still null.
 */
export function primaryChoice(settings) {
	return hasStoredKey(settings)
		? { command: "session.new", label: "New session" }
		: { command: "settings.open", label: SETUP_ACTION };
}

/** The command half, kept for callers that only need the dispatch target. */
export function primaryAction(settings) {
	return primaryChoice(settings).command;
}
