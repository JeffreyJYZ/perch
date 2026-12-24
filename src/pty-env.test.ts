/**
 * A coding agent's terminal must keep the transport variables a developer relies on, and must never
 * hand the page's own secrets to the child. crust 0.2.33 replaced inherited environments with an
 * explicit one, so `pty.envPassthrough` is the only route back for git's ssh/credential variables and
 * the proxy set. These tests drive the real pty (Bun.Terminal) with the app's own shipped list.
 *
 * The secret names are crust's `BRIDGE_TOKEN_VAR`, `DEV_HANDSHAKE_FILE_VAR` and `GUARD_TOKEN_VAR`,
 * read from `node_modules/crust/src/vite.ts`, `dev-handshake-path.ts` and
 * `runtime-crash-guard-token.ts`. They are spelled here rather than imported: importing those modules
 * drags crust's implementation through this repo's typecheck, which the local shim exists to avoid.
 *
 * The child environment and the completion signal are built in `pty-env-child.ts`: the environment
 * is an explicit record applied only for the synchronous `open` crust snapshots it in, and
 * completion is the child's own marker line, never a fixed grace after exit. Neither depends on
 * the caller's environment or on timing under load.
 */

import { afterAll, expect, test } from "bun:test";
import config from "../crust.config.ts";
import { removePtyChildScript, runPrintenv } from "./pty-env-child.ts";

/** The list the app ships; a test must read it, never restate it, or the proof is of the copy. */
const PASSTHROUGH: readonly string[] = config.pty?.envPassthrough ?? [];

const SECRETS = [
	"CRUST_BRIDGE_TOKEN",
	"CRUST_DEV_FILE",
	"CRUST_CRASH_GUARD_TOKEN",
] as const;
const TOKEN = "perch-pty-secret-do-not-leak";

/** The minimum a developer's terminal needs; a future edit that drops one fails here by name. */
const REQUIRED = [
	"SSH_AUTH_SOCK",
	"GIT_ASKPASS",
	"GIT_TERMINAL_PROMPT",
	"GIT_SSH",
	"GIT_SSH_COMMAND",
	"HTTP_PROXY",
	"HTTPS_PROXY",
	"NO_PROXY",
	"ALL_PROXY",
	"http_proxy",
	"https_proxy",
	"no_proxy",
	"all_proxy",
] as const;

afterAll(() => removePtyChildScript());

test("the shipped list reaches a real pty child", async () => {
	const wanted: Record<string, string> = {
		// A stand-in agent socket: the value matters, not a reachable one.
		SSH_AUTH_SOCK: "/tmp/perch-pty-agent.sock",
		HTTPS_PROXY: "http://127.0.0.1:65535",
		GIT_SSH_COMMAND: "ssh -o BatchMode=yes",
	};
	const lines = await runPrintenv(PASSTHROUGH, wanted);
	for (const [name, value] of Object.entries(wanted)) {
		expect(lines).toContain(`${name}=${value}`);
	}
}, 10_000);

test("a secret named in the list still never reaches the child", async () => {
	const secretEnv: Record<string, string> = {};
	for (const name of SECRETS) secretEnv[name] = `${TOKEN}-${name}`;
	// Named on purpose: the list must not be able to restore a secret, which is the whole fix.
	const lines = await runPrintenv([...PASSTHROUGH, ...SECRETS], secretEnv);
	expect(lines.filter((line) => line.includes(TOKEN))).toEqual([]);
	for (const name of SECRETS) {
		expect(lines.some((line) => line.startsWith(`${name}=`))).toBe(false);
	}
}, 10_000);

test("the config names the required variables and carries no secret or wildcard", () => {
	for (const name of REQUIRED) expect(PASSTHROUGH).toContain(name);
	const folded = PASSTHROUGH.map((name) => name.toUpperCase());
	for (const secret of SECRETS) expect(folded).not.toContain(secret);
	// `*` is not a variable name, and crust's validator refuses one; assert the shape here too.
	for (const name of PASSTHROUGH)
		expect(name).toMatch(/^[A-Za-z_][A-Za-z0-9_]*$/);
});
