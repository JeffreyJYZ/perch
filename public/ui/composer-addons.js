// Composer add-ons that already own their DOM and CSS. Split out of composer.js
// so that file stays under the line cap; each mount is independent and optional.
import { mount as mountGoalLine } from "./goal-line.js";
import { mount as mountTodoPill } from "./todo-pill.js";
import { mount as mountSnippets } from "./snippets.js";

export function mountAddons(root, ctx, ta) {
	mountGoalLine(root, ctx, ta);
	mountTodoPill(root, ctx, ta);
	return mountSnippets(root, ctx, ta);
}
