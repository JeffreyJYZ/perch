/** JSON-RPC 2.0 over a one-message-per-line channel. One client per server connection. */
export interface Channel {
	send(frame: string): void;
	onMessage(listener: (frame: string) => void): void;
	onClose(listener: () => void): void;
	close(): void;
	readonly alive: boolean;
}

/** The exact bytes written to a transport. The trailing newline is the frame boundary. */
export function frame(message: unknown): string {
	return `${JSON.stringify(message)}\n`;
}

interface Pending {
	resolve: (value: unknown) => void;
	reject: (error: Error) => void;
	timer: ReturnType<typeof setTimeout>;
}

interface Reply {
	id?: number;
	result?: unknown;
	error?: { message?: string };
}

export class RpcClient {
	readonly #pending = new Map<number, Pending>();
	#next = 0;
	#closed = false;

	constructor(
		private readonly channel: Channel,
		private readonly label: string,
		private readonly timeoutMs = 30000,
	) {
		channel.onMessage((text) => this.#receive(text));
		channel.onClose(() => this.#failAll("transport closed"));
	}

	get alive(): boolean {
		return !this.#closed && this.channel.alive;
	}

	request(method: string, params: unknown): Promise<unknown> {
		if (!this.alive) return Promise.reject(new Error(`${this.label}: transport closed`));
		const id = ++this.#next;
		return new Promise<unknown>((resolve, reject) => {
			const timer = setTimeout(() => {
				this.#pending.delete(id);
				reject(new Error(`${this.label} did not answer within ${Math.round(this.timeoutMs / 1000)}s`));
			}, this.timeoutMs);
			this.#pending.set(id, { resolve, reject, timer });
			try {
				this.channel.send(frame({ jsonrpc: "2.0", id, method, params }));
			} catch (error) {
				this.#pending.delete(id);
				clearTimeout(timer);
				reject(error instanceof Error ? error : new Error(String(error)));
			}
		});
	}

	notify(method: string, params: unknown): void {
		if (this.alive) this.channel.send(frame({ jsonrpc: "2.0", method, params }));
	}

	#receive(text: string): void {
		let reply: Reply;
		try {
			reply = JSON.parse(text) as Reply;
		} catch {
			return;
		}
		if (typeof reply?.id !== "number") return;
		const pending = this.#pending.get(reply.id);
		if (!pending) return;
		this.#pending.delete(reply.id);
		clearTimeout(pending.timer);
		if (reply.error) {
			pending.reject(new Error(`${this.label}: ${reply.error.message ?? "request failed"}`));
		} else {
			pending.resolve(reply.result);
		}
	}

	#failAll(reason: string): void {
		for (const [id, pending] of this.#pending) {
			this.#pending.delete(id);
			clearTimeout(pending.timer);
			pending.reject(new Error(`${this.label}: ${reason}`));
		}
	}

	close(): void {
		if (this.#closed) return;
		this.#closed = true;
		this.#failAll("transport closed");
		this.channel.close();
	}
}
