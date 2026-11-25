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
	progressMs?: number;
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

	private get owner(): string {
		return `${this.options.label} pid ${this.options.pid}`;
	}

	private write(): void {
		const fd = openSync(this.options.path, "wx");
		try {
			writeSync(
				fd,
				`pid=${this.options.pid}\nlabel=${this.options.label}\nsince=${(this.options.now ?? (() => new Date().toISOString()))()}\n`,
			);
		} finally {
			closeSync(fd);
		}
	}

	constructor(private readonly options: LockOptions) {
		// A full 20-surface capture takes ~4 minutes; both waiters must outlast it.
		this.timeoutMs = options.timeoutMs ?? 600_000;
		this.pollMs = options.pollMs ?? 2_000;
	}

	/** Block until this run owns the lock, or throw `capture still locked`. */
	async acquire(): Promise<void> {
		const started = Date.now();
		const deadline = started + this.timeoutMs;
		const progressMs = this.options.progressMs ?? 15_000;
		let nextProgress = started;
		for (;;) {
			try {
				this.write();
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
			const owner = `capture locked by ${existing.label} pid ${existing.pid} since ${existing.since}`;
			const now = Date.now();
			if (now >= nextProgress) {
				const held = Number.isFinite(Date.parse(existing.since))
					? Math.round((now - Date.parse(existing.since)) / 1000)
					: -1;
				this.options.onMessage?.(
					`${owner} · waited ${Math.round((now - started) / 1000)}s · held ${held < 0 ? "unknown" : `${held}s`}`,
				);
				nextProgress = now + progressMs;
			}
			if (now >= deadline) {
				const held = Number.isFinite(Date.parse(existing.since))
					? Math.round((now - Date.parse(existing.since)) / 1000)
					: -1;
				throw new Error(
					`capture still locked by ${existing.label} pid ${existing.pid} for ${held < 0 ? "unknown" : `${held}s`} after waiting ${Math.round(this.timeoutMs / 1000)}s`,
				);
			}
			await (this.options.sleep ?? ((ms: number) => Bun.sleep(ms)))(this.pollMs);
		}
	}

	/** The mid-run proof: the file must still name this run while anything is live. */
	assertHeld(): void {
		if (!this.held) throw new Error(`capture lock not held by ${this.owner}`);
		const owner = readLock(this.options.path);
		if (owner?.pid !== this.options.pid || owner.label !== this.options.label)
			throw new Error(`capture lock lost by ${this.owner}: ${JSON.stringify(owner)}`);
	}

	/** Recover an erased lock only when no other owner took its place. */
	assertHeldOrRenew(): void {
		try {
			this.assertHeld();
		} catch (error) {
			if (!this.held) throw error;
			if (readLock(this.options.path)) throw error;
			this.write();
		}
		this.assertHeld();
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
