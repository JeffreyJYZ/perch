/** stdio transport: a child spoken to over newline-framed JSON-RPC on its pipes. */
import type { Channel } from "./jsonrpc.ts";

export interface Spawned {
	write(line: string): void;
	read(): AsyncIterable<Uint8Array>;
	kill(): void;
}

export type Spawner = (command: string, args: string[]) => Spawned;

/** The real child, used at runtime; tests inject a fake and never spawn a process. */
export const spawnStdio: Spawner = (command, args) => {
	const proc = Bun.spawn([command, ...args], {
		stdin: "pipe",
		stdout: "pipe",
		stderr: "inherit",
	});
	return {
		write: (line) => proc.stdin.write(line),
		read: () => proc.stdout as unknown as AsyncIterable<Uint8Array>,
		kill: () => proc.kill(),
	};
};

export function stdioChannel(command: string, args: string[], spawn: Spawner = spawnStdio): Channel {
	const proc = spawn(command, args);
	const messages: ((frame: string) => void)[] = [];
	const closers: (() => void)[] = [];
	const decoder = new TextDecoder();
	let buffer = "";
	let alive = true;

	const pump = async (): Promise<void> => {
		try {
			for await (const chunk of proc.read()) {
				buffer += decoder.decode(chunk, { stream: true });
				let at: number;
				while ((at = buffer.indexOf("\n")) >= 0) {
					const line = buffer.slice(0, at);
					buffer = buffer.slice(at + 1);
					if (line.trim()) for (const listener of [...messages]) listener(line);
				}
			}
		} catch {
			// A child that exited closes its stdout mid-frame; the partial line is discarded.
		} finally {
			alive = false;
			for (const listener of [...closers]) listener();
		}
	};
	void pump();

	return {
		get alive() {
			return alive;
		},
		send: (line) => proc.write(line),
		onMessage: (listener) => messages.push(listener),
		onClose: (listener) => closers.push(listener),
		close: () => {
			if (!alive) return;
			alive = false;
			proc.kill();
			for (const listener of [...closers]) listener();
		},
	};
}
