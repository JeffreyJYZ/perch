/**
 * The real-pty child `pty-env.test.ts` asserts on, plus the two races its helper closes.
 *
 * Environment: crust's `childEnv` snapshots `process.env` synchronously inside `pty.open`, so
 * `runPrintenv` writes the explicit record, opens, and restores `process.env` in that same turn.
 * The child's environment is the record passed in, identical whatever the parent process holds,
 * and no sibling test sharing the process can disturb it during the async collection.
 *
 * Completion: the measured flake was the old fixed 50 ms grace after exit plus a close in the exit
 * handler, which lost every frame after the first under load (the received array ended mid-line
 * at `LAN`). The child therefore prints a marker line after `printenv` on the same stream and then
 * stays alive reading its terminal, so no exit can beat the marker's delivery and no close-on-exit
 * can drop buffered frames: resolution waits for the marker bytes, the harness closes the
 * terminal, and only then does the child end. A slow or cold pty cannot truncate the assertion.
 */

import { chmodSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import * as crustPlugins from "crust/plugin";

/** What the test needs from `crust/plugin`; the shim declares only what the app itself imports. */
type OpenAnswer = { ok: boolean; id?: string };
type PtyPlugin = {
	commands: {
		open(
			args: { cols: number; rows: number },
			ctx: { emit(event: string, data: unknown): void },
		): OpenAnswer;
		close(args: { id: string }): unknown;
	};
};
type CreatePty = (
	options: { shell?: string; envPassthrough?: readonly string[] },
	os?: string,
) => PtyPlugin;

const createPtyPlugin = (
	crustPlugins as unknown as { createPtyPlugin: CreatePty }
).createPtyPlugin;

/**
 * The completion marker printed after `printenv`, in order after every environment line. It is
 * printed by the child itself on the stream the assertion reads, so its arrival proves every
 * earlier line has arrived.
 */
const SENTINEL = "PERCH_PTY_ENV_COMPLETE";

/**
 * The child program, written once: `printenv`, the marker, then a blocking read. Declared as the
 * host shell because the plugin only runs the program the host named; a script keeps the no-rc
 * property of printing the child's own environment directly while adding the in-order completion
 * signal, and the read keeps the child alive until the harness closes the terminal after the
 * marker arrives, so the marker's delivery never races the child's exit.
 */
const SCRIPT_DIR = mkdtempSync(join(tmpdir(), "perch-pty-env-"));
const CHILD_SCRIPT = join(SCRIPT_DIR, "printenv-done.sh");
writeFileSync(
	CHILD_SCRIPT,
	`#!/bin/sh\n/usr/bin/printenv\nprintf '%s\\n' '${SENTINEL}'\nread line\n`,
);
chmodSync(CHILD_SCRIPT, 0o755);

/** Remove the child script; the test owning this helper calls it when its suite is done. */
export function removePtyChildScript(): void {
	rmSync(SCRIPT_DIR, { recursive: true, force: true });
}

/**
 * Open a real pty running the marker script with exactly `env` applied. The terminal is closed
 * only once the marker has been received; an exit with no marker fails by name with what arrived.
 */
export function runPrintenv(
	passthrough: readonly string[],
	env: Record<string, string>,
): Promise<string[]> {
	return new Promise((resolve, reject) => {
		const plugin = createPtyPlugin({
			shell: CHILD_SCRIPT,
			envPassthrough: passthrough,
		});
		let text = "";
		let id: string | undefined;
		let settled = false;
		let exitTimer: ReturnType<typeof setTimeout> | undefined;
		const lines = (): string[] => text.split(/\r?\n/);
		const fail = (error: Error): void => {
			if (settled) return;
			settled = true;
			clearTimeout(overall);
			if (exitTimer !== undefined) clearTimeout(exitTimer);
			if (id !== undefined) plugin.commands.close({ id });
			reject(error);
		};
		const finish = (): void => {
			if (settled) return;
			settled = true;
			clearTimeout(overall);
			if (exitTimer !== undefined) clearTimeout(exitTimer);
			if (id !== undefined) plugin.commands.close({ id });
			resolve(lines());
		};
		const overall = setTimeout(
			() =>
				fail(
					new Error(
						`pty child sent no completion marker within 5 s; received ${JSON.stringify(lines())}`,
					),
				),
			5000,
		);
		const saved = new Map<string, string | undefined>();
		for (const [name, value] of Object.entries(env)) {
			saved.set(name, process.env[name]);
			process.env[name] = value;
		}
		let answer: OpenAnswer;
		try {
			answer = plugin.commands.open(
				{ cols: 80, rows: 24 },
				{
					emit: (event, data) => {
						if (event === "pty-data") {
							const frame = data as { chunk: string };
							text += Buffer.from(frame.chunk, "base64").toString(
								"utf8",
							);
							if (text.includes(SENTINEL)) finish();
						}
						if (
							event === "pty-exit" &&
							!settled &&
							exitTimer === undefined
						) {
							// Failure path only: buffered frames may still land after exit, so give them a
							// bounded window before failing by name. The passing path never waits on this.
							exitTimer = setTimeout(
								() =>
									fail(
										new Error(
											`pty child exited before the completion marker; received ${JSON.stringify(lines())}`,
										),
									),
								2000,
							);
						}
					},
				},
			);
		} finally {
			for (const [name, value] of saved) {
				if (value === undefined) delete process.env[name];
				else process.env[name] = value;
			}
		}
		if (!answer.ok || answer.id === undefined) {
			clearTimeout(overall);
			reject(new Error(`pty.open refused: ${JSON.stringify(answer)}`));
			return;
		}
		id = answer.id;
	});
}
