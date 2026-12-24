/**
 * Detached launch for a background job. The shell writes both streams straight into a temp file,
 * so there is no pipe to drain and no output buffer in memory. The kill rule is the whole process
 * group: `-pid` takes the shell and every child it started with it.
 */
import { spawn } from "bun";
import { join } from "node:path";
import { savedShellPath } from "../../store/settings-shell.ts";
import { message } from "../tools/exec-support.ts";
import { killGroup, type JobRegistry } from "./registry.ts";

export { killGroup } from "./registry.ts";

let seq = 0;

export type StartOutcome =
	| { ok: true; jobId: string; pid: number }
	| { ok: false; reason: string };

/** Only what startJob needs from Bun.spawn; tests inject a recorder so nothing real runs. */
export interface SpawnedProcess {
	pid: number;
	exited: Promise<number | null>;
	signalCode: string | number | null;
}

export type JobSpawner = (
	argv: string[],
	options: { cwd: string; stdout: "ignore"; stderr: "ignore"; detached: boolean },
) => SpawnedProcess;

const defaultSpawner: JobSpawner = (argv, options) => spawn(argv, options);

export async function startJob(
	command: string,
	cwd: string,
	registry: JobRegistry,
	spawner: JobSpawner = defaultSpawner,
): Promise<StartOutcome> {
	const id = `job-${Date.now().toString(36)}-${++seq}`;
	const outputPath = join(registry.tempDir(), `${id}.log`);
	const win = process.platform === "win32";
	// One redirect around the whole command keeps stdout and stderr in production order.
	const argv = win
		? ["cmd.exe", "/d", "/s", "/c", command]
		: [savedShellPath(), "-c", `{\n${command}\n} > "${outputPath}" 2>&1`];
	let proc: SpawnedProcess;
	try {
		proc = spawner(argv, { cwd, stdout: "ignore", stderr: "ignore", detached: true });
	} catch (error) {
		return { ok: false, reason: `bash could not start background job: ${message(error)}` };
	}

	const added = registry.add({ id, command, cwd, pid: proc.pid, outputPath });
	if (!added.ok) {
		killGroup(proc.pid);
		return added;
	}
	// Do not await: the job outlives the tool call that started it. proc.exited still observes the
	// shell's status, so a non-zero exit closes the record with a code instead of a tool failure.
	void proc.exited.then(
		(code) => registry.finish(id, code, proc.signalCode),
		() => registry.finish(id, null, proc.signalCode),
	);
	return { ok: true, jobId: id, pid: proc.pid };
}
