/**
 * One hard budget for one surface: at most three attempts and 60 s total. Every
 * attempt is printed to stderr before it starts, and the budget race kills only
 * the PIDs this attempt launched. No caller pipeline can hide a hang.
 */
export const MAX_ATTEMPTS = 3;
export const SURFACE_BUDGET_MS = 60_000;
/** Below this, a fresh launch could not be torn down before the deadline. */
const MIN_ATTEMPT_MS = 2_000;

export type AttemptOptions<T> = {
	label: string;
	budgetMs?: number;
	attempts?: number;
	progress: (line: string) => void;
	success: (value: T) => boolean;
	reason: (value: T) => string;
	run: (attempt: number, remainingMs: number) => Promise<T>;
	/** Bound a stalled attempt by killing the exact processes it launched. */
	onTimeout?: () => void;
	now?: () => number;
	/** Tests shorten this; a real run never starts a launch it cannot tear down. */
	minAttemptMs?: number;
};

export type AttemptResult<T> = { value?: T; attempts: number; reason: string; elapsedMs: number };

export async function runAttempts<T>(options: AttemptOptions<T>): Promise<AttemptResult<T>> {
	const now = options.now ?? Date.now;
	const started = now();
	const budget = options.budgetMs ?? SURFACE_BUDGET_MS;
	const maximum = options.attempts ?? MAX_ATTEMPTS;
	const deadline = started + budget;
	let reason = "no attempt produced a result";
	let used = 0;
	for (let attempt = 1; attempt <= maximum; attempt += 1) {
		used = attempt - 1;
		const remaining = deadline - now();
		if (remaining < (options.minAttemptMs ?? MIN_ATTEMPT_MS)) {
			const cause = reason === "no attempt produced a result" ? "" : `${reason} · `;
			reason = `${cause}budget exhausted after ${now() - started}ms (${used}/${maximum} attempts)`;
			break;
		}
		used = attempt;
		options.progress(
			`${options.label} attempt ${attempt}/${maximum} remaining ${Math.round(remaining)}ms`,
		);
		let timer: ReturnType<typeof setTimeout> | undefined;
		const expired = new Promise<never>((_, reject) => {
			timer = setTimeout(() => {
				options.onTimeout?.();
				reject(new Error(`attempt ${attempt} exceeded the ${budget}ms surface budget`));
			}, remaining);
		});
		try {
			const value = await Promise.race([options.run(attempt, remaining), expired]);
			if (options.success(value)) {
				return { value, attempts: attempt, reason: "", elapsedMs: now() - started };
			}
			reason = options.reason(value) || "no frame";
			options.progress(`${options.label} attempt ${attempt}/${maximum} failed: ${reason}`);
		} catch (error) {
			reason = `attempt ${attempt} threw: ${String(error)}`;
			options.progress(`${options.label} attempt ${attempt}/${maximum} failed: ${reason}`);
		} finally {
			if (timer !== undefined) clearTimeout(timer);
		}
	}
	return { attempts: used, reason, elapsedMs: now() - started };
}
