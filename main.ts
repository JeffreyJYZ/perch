/**
 * Bootstrap. The platform's keychain and folder panel are the only native halves the backend needs;
 * both come from crust's own adapters, loaded from its package so no frontend code sees them.
 */
import { app } from "crust";
import { createDialogPlugin, createKeychainPlugin } from "crust/plugin";
import { registerCommands } from "./src/rpc.ts";
import { startServer, type ServerHandle } from "./src/server/api.ts";
import { serverEnabled } from "./src/server/config.ts";
import { KEYCHAIN_ACCOUNT, KEYCHAIN_SERVICE, keychain, setKeychain } from "./src/store/keychain.ts";
import * as sessions from "./src/store/session.ts";
import * as unread from "./src/store/unread.ts";

type SecretResult = { ok: true; found: boolean; secret?: string } | { ok: false; message?: string };
type WriteResult = { ok: boolean; message?: string };
type KeyAdapter = NonNullable<Parameters<typeof createKeychainPlugin>[0]>;
type DialogAdapter = NonNullable<Parameters<typeof createDialogPlugin>[0]>;

/** crust exports TS, not a dist subpath; resolve from its package entry instead of a guessed path. */
async function native<T>(file: string): Promise<T | undefined> {
	try {
		const root = new URL("./", import.meta.resolve("crust"));
		return (await import(new URL(file, root).href)) as T;
	} catch (error) {
		console.log(`  native    ${file}: ${error instanceof Error ? error.message : String(error)}`);
		return undefined;
	}
}

async function installKeychain(): Promise<void> {
	if (process.platform !== "darwin") return;
	const source = await native<{ darwinKeychainAdapter: () => KeyAdapter }>(
		"platform/darwin/keychain.ts",
	);
	if (!source) return;
	const plugin = createKeychainPlugin(source.darwinKeychainAdapter());
	setKeychain({
		get(service, account) {
			const result = plugin.commands.get({ service, account }) as SecretResult;
			if (result.ok && result.found) return { found: true, secret: result.secret };
			return { found: false };
		},
		set(service, account, secret) {
			const result = plugin.commands.set({ service, account, secret }) as WriteResult;
			if (!result.ok) throw new Error(result.message ?? "keychain.set refused the write");
		},
		delete(service, account) {
			const result = plugin.commands.delete({ service, account }) as WriteResult;
			if (!result.ok) throw new Error(result.message ?? "keychain.delete refused");
		},
	});
}

function apiKey(): string {
	try {
		const stored = keychain().get(KEYCHAIN_SERVICE, KEYCHAIN_ACCOUNT);
		if (stored.found && typeof stored.secret === "string") return stored.secret;
	} catch {
		// An unavailable keychain is not a reason to send an empty bearer header.
	}
	return (
		process.env.PERCH_API_KEY ??
		process.env.OPENROUTER_API_KEY ??
		process.env.OPENAI_API_KEY ??
		""
	);
}

async function pickWorktree(): Promise<{ path: string | null }> {
	if (process.platform !== "darwin") return { path: null };
	const source = await native<{ darwinDialogAdapter: () => DialogAdapter }>(
		"platform/darwin/dialog.ts",
	);
	if (!source) return { path: null };
	try {
		const panel = createDialogPlugin(source.darwinDialogAdapter());
		const answer = (await panel.commands.openPanel({ directory: true })) as {
			paths?: unknown;
		};
		const first = Array.isArray(answer.paths) ? answer.paths[0] : undefined;
		return typeof first === "string" ? { path: first } : { path: null };
	} catch (error) {
		console.log(`  picker    ${error instanceof Error ? error.message : String(error)}`);
		return { path: null };
	}
}

await installKeychain();
const rpc = registerCommands({ apiKey, pick: pickWorktree });
// Unread counts and the seen cursor. Separate from the protocol's COMMANDS so this
// lane needs no edit to rpc.ts; app:invoke already grants every app command.
app.command("unread.list", () => unread.all());
app.command("unread.seen", (args: Record<string, unknown>) => {
	const id = typeof args?.id === "string" ? args.id : "";
	if (!id) throw new Error("unread.seen needs a session id");
	return { id, seq: unread.markSeenTail(id) };
});
let server: ServerHandle | undefined;
app.on("ready", () => {
	console.log("  ready     perch-crust backend listening");
	if (!serverEnabled()) return;
	server = startServer({
		dispatch: rpc.dispatch,
		list: () => sessions.list(),
		note: (line) => console.log(`  server    ${line}`),
	});
	if (server) console.log(`  server    listening on 127.0.0.1:${server.port}`);
});
app.on("window-all-closed", () => {
	console.log("  window    closed; quitting");
});
app.on("before-quit", () => {
	server?.stop();
	server = undefined;
});
await app.run();
