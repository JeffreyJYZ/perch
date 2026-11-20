/** One index.ts line for the web + todo lane: it owns three tools. */
import type { ToolRegistry } from "./registry.ts";
import { register as registerFetch } from "./fetch.ts";
import { register as registerSearch } from "./search.ts";
import { register as registerTodo } from "./todo.ts";

export function register(registry: ToolRegistry): void {
	registerFetch(registry);
	registerSearch(registry);
	registerTodo(registry);
}
