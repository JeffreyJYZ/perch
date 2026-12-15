/**
 * The geometry audit boots the same probe config as the capture matrix, so it
 * must clear the same orphans. A killed run leaves a runtime holding the bridge
 * port with its parent gone; the next surface then connects to a stale app and
 * its row reads "no count line" instead of a measurement. Reap before every
 * boot, not just at entry: an earlier surface in this run can leave one too.
 */
import {
	type Killer,
	type ProcessLister,
	reapOrphanRuntimes,
	systemProcessTable,
} from "../capture-surfaces/reap-orphans.ts";

export type ReapDeps = { lister: ProcessLister; killer: Killer };

const defaultKiller: Killer = (pid, signal) => {
	try {
		process.kill(pid, signal);
	} catch {}
};

/** Orphaned probe runtimes cleared before one surface boots. Never a sibling's live child. */
export async function reapBeforeSurface(repoRoot: string, deps: ReapDeps = {}): Promise<number> {
	return reapOrphanRuntimes({
		lister: deps.lister ?? systemProcessTable,
		killer: deps.killer ?? defaultKiller,
		repoRoot,
	});
}
