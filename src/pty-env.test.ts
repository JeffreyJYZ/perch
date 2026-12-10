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
 */

import { expect, test } from "bun:test";
import * as crustPlugins from "crust/plugin";
import config from "../crust.config.ts";

/** What this test needs from `crust/plugin`; the shim declares only what the app itself imports. */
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

const createPtyPlugin = (crustPlugins as unknown as { createPtyPlugin: CreatePty }).createPtyPlugin;

/** The list the app ships; a test must read it, never restate it, or the proof is of the copy. */
const PASSTHROUGH: readonly string[] = config.pty?.envPassthrough ?? [];

const SECRETS = ["CRUST_BRIDGE_TOKEN", "CRUST_DEV_FILE", "CRUST_CRASH_GUARD_TOKEN"] as const;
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

/**
 * Open a real pty whose program is `printenv`, so the child's own environment is the output: no
 * keystrokes, no prompt, no login rc to re-source anything a passthrough entry was meant to carry.
 * `printenv` is a legal host shell because the plugin compares the program to what the host named.
 */
function runPrintenv(passthrough: readonly string[]): Promise<string[]> {
	return new Promise((resolve, reject) => {
		const chunks: string[] = [];
		let id: string | undefined;
		const timer = setTimeout(() => reject(new Error("pty child did not exit within 5 s")), 5000);
		const plugin = createPtyPlugin({ shell: "/usr/bin/printenv", envPassthrough: passthrough });

		const answer = plugin.commands.open(
			{ cols: 80, rows: 24 },
			{
				emit: (event, data) => {
					if (event === "pty-data") {
						const frame = data as { chunk: string };
						chunks.push(Buffer.from(frame.chunk, "base64").toString("utf8"));
					}
					if (event === "pty-exit") {
						clearTimeout(timer);
						if (id !== undefined) plugin.commands.close({ id });
						// The exit event can beat the last data frame by a tick.
						setTimeout(() => resolve(chunks.join("").split(/\r?\n/)), 50);
					}
				},
			},
		);
		if (!answer.ok || answer.id === undefined) {
			clearTimeout(timer);
			reject(new Error(`pty.open refused: ${JSON.stringify(answer)}`));
			return;
		}
		id = answer.id;
	});
}

test("the shipped list reaches a real pty child", async () => {
	const saved = new Map<string, string | undefined>();
	const wanted: Record<string, string> = {
		// A stand-in agent socket: the value matters, not a reachable one.
		SSH_AUTH_SOCK: "/tmp/perch-pty-agent.sock",
		HTTPS_PROXY: "http://127.0.0.1:65535",
		GIT_SSH_COMMAND: "ssh -o BatchMode=yes",
	};
	try {
		for (const [name, value] of Object.entries(wanted)) {
			saved.set(name, process.env[name]);
			process.env[name] = value;
		}
		const lines = await runPrintenv(PASSTHROUGH);
		for (const [name, value] of Object.entries(wanted)) {
			expect(lines).toContain(`${name}=${value}`);
		}
	} finally {
		for (const [name, value] of saved) {
			if (value === undefined) delete process.env[name];
			else process.env[name] = value;
		}
	}
}, 10_000);

test("a secret named in the list still never reaches the child", async () => {
	const saved = new Map<string, string | undefined>();
	try {
		for (const name of SECRETS) {
			saved.set(name, process.env[name]);
			process.env[name] = `${TOKEN}-${name}`;
		}
		// Named on purpose: the list must not be able to restore a secret, which is the whole fix.
		const lines = await runPrintenv([...PASSTHROUGH, ...SECRETS]);
		expect(lines.filter((line) => line.includes(TOKEN))).toEqual([]);
		for (const name of SECRETS) {
			expect(lines.some((line) => line.startsWith(`${name}=`))).toBe(false);
		}
	} finally {
		for (const [name, value] of saved) {
			if (value === undefined) delete process.env[name];
			else process.env[name] = value;
		}
	}
}, 10_000);

test("the config names the required variables and carries no secret or wildcard", () => {
	for (const name of REQUIRED) expect(PASSTHROUGH).toContain(name);
	const folded = PASSTHROUGH.map((name) => name.toUpperCase());
	for (const secret of SECRETS) expect(folded).not.toContain(secret);
	// `*` is not a variable name, and crust's validator refuses one; assert the shape here too.
	for (const name of PASSTHROUGH) expect(name).toMatch(/^[A-Za-z_][A-Za-z0-9_]*$/);
});
