/**
 * Process-wide registry of detached shell jobs. Output lives in a temp file, never in memory;
 * the registry holds only status fields and a path. A finished job stays listed with its exit code.
 */
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

export const JOB_CAP = 16;

export interface JobRecord {
	id: string;
	command: string;
	cwd: string;
	startedAt: number;
	pid: number;
	outputPath: string;
	running: boolean;
	exitCode?: number | null;
	signal?: string | number | null;
	finishedAt?: number;
}

/** What `jobs list` returns: the brief's five fields, nothing else. */
export interface JobView {
	id: string;
	command: string;
	startedAt: number;
	running: boolean;
	exitCode?: number | null;
}

export interface SpawnInit {
	id: string;
	command: string;
	cwd: string;
	pid: number;
	outputPath: string;
}

export interface CappedRead {
	ok: true;
	output: string;
	running: boolean;
	exitCode: number | null;
	truncated?: { kept: number; removed: number; unit: "bytes" };
}

type Outcome =
	| { ok: true }
	| { ok: false; reason: string };

type Listener = () => void;

/** Terminate the group: SIGTERM, then SIGKILL after half a second for children that hang. */
export function killGroup(pid: number, waitMs = 500): void {
	if (process.platform === "win32") return;
	const signal = (name: "SIGTERM" | "SIGKILL"): void => {
		try {
			process.kill(-pid, name);
		} catch {
			// Group already gone.
		}
	};
	signal("SIGTERM");
	const timer = setTimeout(() => signal("SIGKILL"), waitMs);
	timer.unref?.();
}

export class JobRegistry {
	readonly #jobs = new Map<string, JobRecord>();
	readonly #listeners = new Set<Listener>();
	#dir: string | undefined;

	/** One temp dir per process, created on first use, never at import time. */
	tempDir(): string {
		return (this.#dir ??= mkdtempSync(join(tmpdir(), "perch-jobs-")));
	}

	add(init: SpawnInit): Outcome {
		if (this.#jobs.size >= JOB_CAP) {
			return { ok: false, reason: `job cap of ${JOB_CAP} reached; kill a job first` };
		}
		const job: JobRecord = { ...init, startedAt: Date.now(), running: true };
		this.#jobs.set(job.id, job);
		this.#notify();
		return { ok: true };
	}

	list(): JobView[] {
		return [...this.#jobs.values()].map((job) => ({
			id: job.id,
			command: job.command,
			startedAt: job.startedAt,
			running: job.running,
			...(job.running ? {} : { exitCode: job.exitCode ?? null }),
		}));
	}

	get(id: string): JobRecord | undefined {
		return this.#jobs.get(id);
	}

	finish(id: string, code: number | null, signal: string | number | null): void {
		const job = this.#jobs.get(id);
		if (!job || !job.running) return;
		job.running = false;
		job.exitCode = code ?? null;
		job.signal = signal ?? null;
		job.finishedAt = Date.now();
		this.#notify();
	}

	/** Read a bounded prefix of the output file. The cap is bytes read, never whole-file text. */
	async read(id: string, cap: number): Promise<CappedRead | { ok: false; reason: string }> {
		const job = this.#jobs.get(id);
		if (!job) return { ok: false, reason: `no job "${id}"` };
		const file = Bun.file(job.outputPath);
		const size = file.size;
		const output = await file.slice(0, cap).text();
		return {
			ok: true,
			output,
			running: job.running,
			exitCode: job.exitCode ?? null,
			...(size <= cap
				? {}
				: { truncated: { kept: cap, removed: size - cap, unit: "bytes" as const } }),
		};
	}

	kill(id: string): { ok: true; killedPid: number } | { ok: false; reason: string } {
		const job = this.#jobs.get(id);
		if (!job) return { ok: false, reason: `no job "${id}"` };
		if (!job.running) return { ok: false, reason: `job "${id}" is not running` };
		killGroup(job.pid);
		return { ok: true, killedPid: job.pid };
	}

	subscribe(fn: Listener): () => void {
		this.#listeners.add(fn);
		return () => this.#listeners.delete(fn);
	}

	/** Test seam: forget records without killing processes the test still owns. */
	clear(): void {
		this.#jobs.clear();
		this.#notify();
	}

	#notify(): void {
		for (const fn of [...this.#listeners]) {
			try {
				fn();
			} catch {
				// One bad listener must not break the registry.
			}
		}
	}
}

/** One registry for the whole process: bash's background path and the jobs tool share it. */
export const jobs = new JobRegistry();
