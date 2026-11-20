/**
 * The one app logger and the two line shapes this backend writes. Crust owns the file, rotation,
 * level filter and redaction; this module only names the fields, so no handler learns them twice.
 */
import { createLog } from "crust";

export const log = createLog("perch");

type Args = Record<string, unknown>;

function sentence(error: unknown): string {
	return error instanceof Error ? error.message : String(error);
}

/** One command line: name, argument keys (never values), duration and outcome. */
export function commandLine(name: string, args: Args, ms: number, result: unknown): void {
	const failed = result instanceof Error;
	log[failed ? "error" : "info"](
		failed ? `dispatch ${name} failed: ${sentence(result)}` : `dispatch ${name} ok`,
		// `keys` is a secret-shaped field name to crust's redactor (key + s), so the key list rides
		// in `shape`: names only, never values.
		{ command: name, ok: !failed, ms, shape: Object.keys(args) },
	);
}

/** A named failure outside dispatch: boot, server bind. */
export function errorLine(name: string, error: unknown): void {
	log.error(`${name} failed: ${sentence(error)}`, { ok: false });
}
