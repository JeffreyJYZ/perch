/**
 * One capture at a time. Two sibling matrices share the worktree, cache and app
 * port, so a second launch does not produce a second result — it destroys the first.
 * The lock is one file created with O_EXCL; creation is the atomic decision.
 */
import { closeSync, openSync, readFileSync, unlinkSync, writeSync } from "node:fs";

export type LockRecord = { pid: number; label: string; since: string };

export type LockOptions = {
	path: string;
	label: string;
	pid: number;
	timeoutMs?: number;
	pollMs?: number;
	sleep?: (ms: number) => Promise<void>;
	isAlive?: (pid: number) => boolean;
	now?: () => string;
	onMessage?: (message: string) => void;
};

export function readLock(path: string): LockRecord | undefined {
	try {
		const text = readFileSync(path, "utf8");
		const get = (key: string) => new RegExp(`^${key}=(.*)$`, "m").exec(text)?.[1]?.trim();
		const pid = Number(get("pid"));
		const label = get("label");
		const since = get("since");
		if (!Number.isInteger(pid) || pid <= 0 || !label || !since) return undefined;
		return { pid, label, since };
	} catch {
		return undefined;
	}
}

/** `ps -p <pid>` via signal 0: a live sibling is the only reason to wait. */
export function pidAlive(pid: number): boolean {
	if (pid === process.pid) return true;
	try {
		process.kill(pid, 0);
		return true;
	} catch (error) {
		return (error as NodeJS.ErrnoException).code === "EPERM";
	}
}

export class CaptureLock {
	private held = false;
	private readonly timeoutMs: number;
	private readonly pollMs: number;

	constructor(private readonly options: LockOptions) {
		this.timeoutMs = options.timeoutMs ?? 180_000;
		this.pollMs = options.pollMs ?? 2_000;
	}

	/** Block until this run owns the lock, or throw `capture still locked`. */
	async acquire(): Promise<void> {
		const deadline = Date.now() + this.timeoutMs;
		for (;;) {
			try {
				const fd = openSync(this.options.path, "wx");
				try {
					writeSync(
						fd,
						`pid=${this.options.pid}\nlabel=${this.options.label}\nsince=${(this.options.now ?? (() => new Date().toISOString()))()}\n`,
					);
				} finally {
					closeSync(fd);
				}
				this.held = true;
				return;
			} catch (error) {
				if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
			}
			const existing = readLock(this.options.path);
			if (!existing || !(this.options.isAlive ?? pidAlive)(existing.pid)) {
				try {
					unlinkSync(this.options.path);
				} catch {}
				this.options.onMessage?.("took over stale lock");
				continue;
			}
			this.options.onMessage?.(
				`capture locked by ${existing.label} pid ${existing.pid} since ${existing.since}`,
			);
			if (Date.now() >= deadline) throw new Error("capture still locked");
			await (this.options.sleep ?? ((ms: number) => Bun.sleep(ms)))(this.pollMs);
		}
	}

	/** Only the owner removes the file; a takeover can never delete a sibling's lock. */
	release(): void {
		if (!this.held) return;
		this.held = false;
		const owner = readLock(this.options.path);
		if (owner?.pid === this.options.pid && owner.label === this.options.label) {
			try {
				unlinkSync(this.options.path);
			} catch {}
		}
	}
}
