// Server state for the settings pane. status exposes only the port and the token file path;
// the token itself is read by server.token alone, on Reveal, so a status poll cannot leak it.
import { existsSync, readFileSync } from "node:fs";
import { serverFile } from "../server/token.ts";
import { getDataDir } from "../store/paths.ts";

type Args = Record<string, unknown>;
type Handler = (args: Args) => unknown | Promise<unknown>;

export type ServerCommands = "server.status" | "server.token";

interface State {
	token: string;
	port: number;
}

function readState(dataDir: string): State | null {
	try {
		const parsed: unknown = JSON.parse(readFileSync(serverFile(dataDir), "utf8"));
		if (parsed === null || typeof parsed !== "object") return null;
		const value = parsed as { token?: unknown; port?: unknown };
		if (typeof value.token !== "string" || !value.token) return null;
		if (typeof value.port !== "number" || !Number.isInteger(value.port)) return null;
		return { token: value.token, port: value.port };
	} catch {
		return null;
	}
}

export const serverCommands: Record<ServerCommands, Handler> = {
	"server.status": () => {
		const dataDir = getDataDir();
		const tokenPath = serverFile(dataDir);
		if (!existsSync(tokenPath)) return { ok: true, enabled: false };
		const state = readState(dataDir);
		if (!state) return { ok: true, enabled: true, tokenPath };
		return {
			ok: true,
			enabled: true,
			url: `http://127.0.0.1:${state.port}`,
			tokenPath,
		};
	},
	"server.token": () => {
		const state = readState(getDataDir());
		if (!state) throw new Error("the server is not running");
		return { ok: true, token: state.token };
	},
};
