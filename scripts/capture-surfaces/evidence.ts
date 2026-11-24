/**
 * Which log lines actually prove a seam ran. Most screen actions are page-side,
 * so they leave no `dispatch <action> ok` line; the `ui.state` drain is the
 * backend record that the parked mailbox was consumed. Only the three actions
 * that cross the bridge as app commands get their own dispatch line.
 */
import type { Boot } from "./boot.ts";

const BACKEND_ACTIONS = new Set(["session.new", "session.open", "settings.save"]);

export function seamEvidence(
	boot: Boot,
	actions: string[],
	seed: string | undefined,
	frame: string | undefined,
): string {
	const lines = boot.logText.split("\n").filter(Boolean);
	const found: string[] = [];
	const take = (needle: string) => {
		const line = lines.find((entry) => entry.includes(needle));
		if (line) found.push(line.trim());
	};
	take("app.ready ready with");
	take("accent boot");
	if (seed) take("transcript seed:");
	take("app.log capture parked");
	if (seed) take("dispatch session.open ok");
	for (const action of actions) {
		if (BACKEND_ACTIONS.has(action)) take(`dispatch ${action} ok`);
	}
	take("dispatch ui.state ok");
	take("capture-metrics scrollHeight=");
	if (frame) take(`capture wrote ${frame}`);
	return found.join(" | ") || "no seam lines";
}
