/** Registry assembly. Each tool lane appends its own import and register call; nobody rewrites this file. */
import { ToolRegistry } from "./registry.ts";
import { register as registerBash } from "./bash.ts";
import { register as registerJobs } from "../jobs/tool.ts";
import { register as registerPatch } from "./patch.ts";
import { register as registerFs } from "./fs-register.ts";
import { register as registerWebTodo } from "./web-todo-register.ts";
import { register as registerSkill } from "./skill.ts";
import { register as registerExecute } from "./execute.ts";
import { register as registerSchedule } from "./schedule.ts";
import { register as registerAsk } from "./ask.ts";

/** All built-in tools, in the order the model sees them. */
export function createToolRegistry(): ToolRegistry {
	const registry = new ToolRegistry();
	registerBash(registry);
	registerJobs(registry);
	registerPatch(registry);
	registerFs(registry);
	registerWebTodo(registry);
	registerSkill(registry);
	registerExecute(registry);
	registerSchedule(registry);
	registerAsk(registry);
	return registry;
}
