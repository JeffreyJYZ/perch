/** Plain-answer surface shared by the tool and the page command, like jobs/page.ts. */
import { REFUSAL } from "./limits.ts";
import { activeScheduler, type ScheduleView } from "./scheduler.ts";
import type { ScheduleEntry } from "./store.ts";

export type ScheduleAnswer =
	| { ok: true; op: "list"; entries: ScheduleView[] }
	| { ok: true; id: string }
	| { ok: true; entry: ScheduleEntry }
	| { ok: false; reason: string };

function text(args: Record<string, unknown>, key: string): string {
	const value = args[key];
	return typeof value === "string" ? value : "";
}

export function scheduleCommand(args: Record<string, unknown>): ScheduleAnswer {
	const scheduler = activeScheduler();
	if (!scheduler) return { ok: false, reason: REFUSAL.noScheduler };
	const op = args.op;
	if (op === "list") {
		const session = text(args, "session");
		return { ok: true, op: "list", entries: scheduler.list(session || undefined) };
	}
	if (op === "cancel") return scheduler.cancel(text(args, "id"));
	if (op === "add") {
		return scheduler.add({ when: args.when, prompt: args.prompt, session: args.session });
	}
	return { ok: false, reason: REFUSAL.op };
}
