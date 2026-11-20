/**
 * Page wiring for the schedule lane. `configureScheduler` is the one call the bootstrap makes;
 * its `dispatch` must be the same function the typed `prompt` command calls, so a due entry takes
 * the ordinary turn path (tools, approvals and cancellation included).
 */
import { scheduleCommand as run, type ScheduleAnswer } from "../agent/schedule/page.ts";
import { Scheduler, setActiveScheduler, type SchedulerDeps } from "../agent/schedule/scheduler.ts";
import { ScheduleStore } from "../agent/schedule/store.ts";

type Config = Pick<SchedulerDeps, "dispatch" | "note" | "sessionExists" | "defaultSession">;

export function configureScheduler(config: Config): Scheduler {
	const scheduler = new Scheduler({
		...config,
		store: new ScheduleStore(),
		now: () => Date.now(),
	});
	setActiveScheduler(scheduler);
	return scheduler;
}

export function scheduleCommand(args: Record<string, unknown>): ScheduleAnswer {
	return run(args);
}
