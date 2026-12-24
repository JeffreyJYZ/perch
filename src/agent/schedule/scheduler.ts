/**
 * Arms due entries onto a clock that tests inject. A due entry never runs a turn itself: it calls
 * `dispatch`, which the page's typed-prompt path also calls. Reload re-arms what has not expired.
 */
import { DROPPED_NOTE, EXPIRED_NOTE, REFUSAL } from "./limits.ts";
import { ScheduleStore, type AddAnswer, type ScheduleEntry } from "./store.ts";
import { parseWhen } from "./when.ts";

export type Timer = unknown;

export interface SchedulerDeps {
	store?: ScheduleStore;
	now?: () => number;
	setTimer?: (fn: () => void, ms: number) => Timer;
	clearTimer?: (timer: Timer) => void;
	sessionExists?: (id: string) => boolean;
	defaultSession?: () => string;
	/** Must be the same function the typed prompt command uses. */
	dispatch: (session: string, prompt: string) => void;
	note?: (session: string, text: string) => void;
}

export interface ScheduleView {
	id: string;
	session: string;
	prompt: string;
	dueAt: number;
}

export interface AddArgs {
	when: unknown;
	prompt: unknown;
	session?: unknown;
}

export type CancelAnswer = { ok: true; id: string } | { ok: false; reason: string };

export class Scheduler {
	readonly #timers = new Map<string, Timer>();

	constructor(private readonly deps: SchedulerDeps) {
		this.reload();
	}

	#store(): ScheduleStore {
		return (this.deps.store ??= new ScheduleStore());
	}

	#now(): number {
		return this.deps.now ? this.deps.now() : Date.now();
	}

	#clear(id: string): void {
		const timer = this.#timers.get(id);
		if (timer === undefined) return;
		if (this.deps.clearTimer) this.deps.clearTimer(timer);
		else clearTimeout(timer as ReturnType<typeof setTimeout>);
		this.#timers.delete(id);
	}

	#arm(entry: ScheduleEntry, now: number): void {
		const delay = Math.max(0, entry.dueAt - now);
		const fn = () => this.fire(entry.id);
		const timer = this.deps.setTimer ? this.deps.setTimer(fn, delay) : setTimeout(fn, delay);
		const unref = (timer as { unref?: () => void } | undefined)?.unref;
		if (typeof unref === "function") unref.call(timer);
		this.#timers.set(entry.id, timer);
	}

	/** Drop expired entries, arm the rest. Safe to call again: old timers go first. */
	reload(): void {
		this.stop();
		const now = this.#now();
		for (const entry of this.#store().all()) {
			if (entry.dueAt <= now) {
				this.#store().remove(entry.id);
				this.deps.note?.(entry.session, EXPIRED_NOTE);
				continue;
			}
			this.#arm(entry, now);
		}
	}

	add(args: AddArgs): AddAnswer {
		const prompt = typeof args.prompt === "string" ? args.prompt.trim() : "";
		if (!prompt) return { ok: false, reason: REFUSAL.emptyPrompt };
		const session =
			typeof args.session === "string" && args.session.trim()
				? args.session.trim()
				: (this.deps.defaultSession?.() ?? "");
		if (!session) return { ok: false, reason: REFUSAL.session };
		const when = parseWhen(args.when, this.#now());
		if (!when.ok) return when;
		const added = this.#store().add(session, prompt, when.dueAt, this.#now());
		if (!added.ok) return added;
		this.#arm(added.entry, this.#now());
		return added;
	}

	cancel(id: string): CancelAnswer {
		const found = this.#store().remove(id);
		if (!found) return { ok: false, reason: REFUSAL.unknown(id) };
		this.#clear(id);
		return { ok: true, id };
	}

	list(session?: string): ScheduleView[] {
		const entries = session ? this.#store().forSession(session) : this.#store().all();
		return entries
			.slice()
			.sort((a, b) => a.dueAt - b.dueAt)
			.map(({ id, session: owner, prompt, dueAt }) => ({ id, session: owner, prompt, dueAt }));
	}

	/** Timer callback. Idempotent: a second call for the same id is a no-op. */
	fire(id: string): void {
		if (!this.#timers.has(id)) return;
		this.#clear(id);
		const entry = this.#store().remove(id);
		if (!entry) return;
		if (this.deps.sessionExists && !this.deps.sessionExists(entry.session)) {
			this.deps.note?.(entry.session, DROPPED_NOTE);
			return;
		}
		this.deps.dispatch(entry.session, entry.prompt);
	}

	stop(): void {
		for (const id of [...this.#timers.keys()]) this.#clear(id);
	}
}

let active: Scheduler | undefined;
export function activeScheduler(): Scheduler | undefined {
	return active;
}
/** Stops the old instance so a reconfigure cannot leave two sets of timers armed. */
export function setActiveScheduler(next: Scheduler | undefined): void {
	active?.stop();
	active = next;
}
