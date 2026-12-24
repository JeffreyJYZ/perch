/** The production lock is shared with capture; tests inject a temp path and short timeout. */
import { mkdirSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { CaptureLock } from "../capture-surfaces/lock.ts";

export const DEFAULT_LOCK_PATH = join(homedir(), "Library", "Caches", "perch-capture", ".lock");

export function createLock(label: string, pid = process.pid): CaptureLock {
	const path = process.env.PERCH_AUDIT_LOCK ?? DEFAULT_LOCK_PATH;
	const timeoutMs = Number(process.env.PERCH_AUDIT_LOCK_TIMEOUT_MS ?? 600_000);
	const pollMs = Number(process.env.PERCH_AUDIT_LOCK_POLL_MS ?? 2_000);
	const progressMs = Number(process.env.PERCH_AUDIT_LOCK_PROGRESS_MS ?? 15_000);
	mkdirSync(dirname(path), { recursive: true });
	let waiting = false;
	return new CaptureLock({
		path,
		label,
		pid,
		timeoutMs,
		pollMs,
		progressMs,
		onMessage: (message) => {
			if (!waiting && message.startsWith("capture locked by")) {
				console.log("audit waiting for capture lock");
				waiting = true;
			}
			console.log(message);
		},
	});
}
