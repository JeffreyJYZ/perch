/** The one surface loop. It records rows and failure lines; teardown stays with the caller. */
import type { CaptureLock } from "./lock.ts";
import { shootSurface } from "./matrix.ts";
import type { RuntimeGuard } from "./processes.ts";
import type { Surface } from "./surfaces.ts";
import type { Row } from "./util.ts";

export type LoopOptions = {
	surfaces: Surface[];
	cache: string;
	preview: string;
	previewLabel?: string;
	worktree: string;
	actions: (name: string) => string[];
	lock: CaptureLock;
	guard: RuntimeGuard;
};

export async function shootAll(options: LoopOptions): Promise<{ rows: Row[]; failures: string[] }> {
	const rows: Row[] = [];
	const failures: string[] = [];
	for (const surface of options.surfaces) {
		const shot = await shootSurface({
			cache: options.cache,
			preview: options.preview,
			previewLabel: options.previewLabel,
			worktree: options.worktree,
			surface,
			actions: options.actions,
			lock: options.lock,
			track: (pid) => options.guard.track(pid),
			trackGroup: (pid) => options.guard.trackGroup(pid),
		});
		rows.push(shot.row);
		if (shot.failure) failures.push(shot.failure);
	}
	return { rows, failures };
}
