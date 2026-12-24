/** One line into index.ts registers the whole fs lane, in the order the model sees them. */
import { register as registerEdit } from "./edit.ts";
import { register as registerGlob } from "./glob.ts";
import { register as registerGrep } from "./grep.ts";
import { register as registerRead } from "./read.ts";
import { register as registerWrite } from "./write.ts";
import type { ToolRegistry } from "./registry.ts";

export function register(registry: ToolRegistry): void {
	registerRead(registry);
	registerWrite(registry);
	registerEdit(registry);
	registerGlob(registry);
	registerGrep(registry);
}
