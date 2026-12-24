/**
 * A second transport onto the same store and loop. It binds loopback on a random port, writes
 * its token at 0600, and removes that file when stopped. A bind failure is one note, not a crash.
 */
import { errorLine, log } from "../log.ts";
import type { SessionMeta } from "../protocol.ts";
import { getDataDir } from "../store/paths.ts";
import { handle, type Dispatch } from "./routes.ts";
import { newToken, removeServerFile, writeServerFile } from "./token.ts";

export interface ServerDeps {
	dispatch: Dispatch;
	list: () => SessionMeta[];
	token?: string;
	dataDir?: string;
	port?: number;
	hostname?: string;
	note?: (line: string) => void;
}

export interface ServerHandle {
	token: string;
	port: number;
	stop: () => void;
}

export function startServer(deps: ServerDeps): ServerHandle | undefined {
	const note = deps.note ?? ((line: string) => console.log(`  server  ${line}`));
	const token = deps.token ?? newToken();
	const dataDir = deps.dataDir ?? getDataDir();
	const hostname = deps.hostname ?? "127.0.0.1";
	try {
		const server = Bun.serve({
			hostname,
			port: deps.port ?? 0,
			fetch: (req) => handle(req, { dispatch: deps.dispatch, list: deps.list, token }),
		});
		const port = server.port ?? deps.port ?? 0;
		const path = writeServerFile(token, port, dataDir);
		log.info("server bound", { port, path });
		return {
			token,
			port,
			stop() {
				try {
					server.stop(true);
				} finally {
					removeServerFile(dataDir);
				}
			},
		};
	} catch (error) {
		errorLine("server bind", error);
		note(`could not bind ${hostname}: ${error instanceof Error ? error.message : String(error)}`);
		return undefined;
	}
}
