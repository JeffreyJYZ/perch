/**
 * One surface through its three bounded attempts. Progress is written straight
 * to fd 2, the lock is asserted before and after the surface, and a timeout
 * kills only the PIDs this attempt recorded — never a sibling's runtime.
 */
import { writeSync } from "node:fs";
import { runAttempts } from "./attempt.ts";
import type { CaptureLock } from "./lock.ts";
import { classifyFailure, failureReason, rowSucceeds } from "./failure.ts";
import { shoot } from "./shoot.ts";
import { type Surface } from "./surfaces.ts";
import { failedRow, type Row } from "./util.ts";

export const progress = (line: string): void =>
	void writeSync(2, `${new Date().toISOString()} ${line}\n`);

export type ShotSurfaceOptions = {
	cache: string;
	preview: string;
	previewLabel?: string;
	worktree: string;
	surface: Surface;
	actions: (name: string) => string[];
	lock: CaptureLock;
	track: (pid: number) => void;
	trackGroup: (pid: number) => void;
};

export async function shootSurface(options: ShotSurfaceOptions): Promise<{ row: Row; failure: string }> {
	const { surface, lock } = options;
	lock.assertHeldOrRenew();
	const label = `${surface.name} ${surface.theme}`;
	const launchers = new Set<number>();
	const groups = new Set<number>();
	let lastEvidence = "";
	const result = await runAttempts<Row>({
		label,
		progress,
		success: rowSucceeds,
		reason: (row) => {
			lastEvidence = row.evidence;
			return failureReason(row.evidence);
		},
		onTimeout: () => {
			for (const pgid of groups) {
				try {
					process.kill(-pgid, "SIGKILL");
				} catch {}
			}
			for (const pid of launchers) {
				try {
					process.kill(pid, "SIGKILL");
				} catch {}
			}
		},
		run: (attempt, remaining) =>
			shoot({
				cache: options.cache,
				preview: options.preview,
				previewLabel: options.previewLabel,
				worktree: options.worktree,
				surface,
				actions: options.actions,
				deadline: Date.now() + remaining,
				track: (pid) => {
					launchers.add(pid);
					options.track(pid);
				},
				trackGroup: (pid) => {
					groups.add(pid);
					options.trackGroup(pid);
				},
			}),
	});
	lock.assertHeld();
	const row = result.value ?? failedRow(surface, lastEvidence || `no result: ${result.reason}`);
	const failure = classifyFailure(label, row, result.reason, result.attempts, result.elapsedMs);
	if (failure) progress(failure);
	return { row, failure };
}
