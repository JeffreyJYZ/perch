/**
 * The bearer token lives in one file beside the settings, mode 0600, and nowhere else.
 * The file carries the bound port so a client can find a loopback server on a random port.
 */
import { randomBytes } from "node:crypto";
import { chmodSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { getDataDir } from "../store/paths.ts";

export const SERVER_FILE = "server.json";

export function serverFile(dataDir: string = getDataDir()): string {
	return join(dataDir, SERVER_FILE);
}

export function newToken(): string {
	return randomBytes(32).toString("hex");
}

/** writeFileSync keeps an existing file's mode, so chmod is explicit, not belt-and-braces. */
export function writeServerFile(token: string, port: number, dataDir: string = getDataDir()): string {
	const path = serverFile(dataDir);
	mkdirSync(dirname(path), { recursive: true });
	writeFileSync(path, `${JSON.stringify({ token, port }, null, 2)}\n`, { mode: 0o600 });
	chmodSync(path, 0o600);
	return path;
}

/** The token file is removed when the app quits, not left behind for the next launch. */
export function removeServerFile(dataDir: string = getDataDir()): void {
	rmSync(serverFile(dataDir), { force: true });
}
