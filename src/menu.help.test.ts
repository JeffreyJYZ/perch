/** The two Help rows park a section-scoped settings.open on the ui-state channel. */
import { expect, mock, test } from "bun:test";
import type { MenuActionName, MenuActions } from "./menu.ts";
import { ACTION_NAMES, buildMenu, leaves } from "./menu.ts";
import { clear, peek } from "./ui-state.ts";

function actions(): MenuActions {
	const table = {} as MenuActions;
	for (const name of ACTION_NAMES) table[name] = mock(() => true);
	return table;
}

test("the Help bar holds Keyboard Shortcuts and About perch", () => {
	const tree = buildMenu(actions());
	const help = tree.find((item) => item.id === "help");
	expect(help?.label).toBe("Help");
	expect(help?.submenu?.map((item) => item.label)).toEqual([
		"Keyboard Shortcuts",
		"About perch",
	]);
	expect(leaves(tree).map((item) => item.label)).toContain("About perch");
});

test("each Help row parks settings.open with its own section", async () => {
	clear();
	const tree = buildMenu(actions());
	const help = tree.find((item) => item.id === "help");
	for (const row of help?.submenu ?? []) await row.onClick?.();
	const parked = peek();
	expect(parked.map((item) => [item.action, item.args?.section])).toEqual([
		["settings.open", "keybinds"],
		["settings.open", "about"],
	]);
	clear();
});

test("Help rows carry no backend action name, only the page mailbox", () => {
	const tree = buildMenu(actions());
	const help = tree.find((item) => item.id === "help");
	for (const row of help?.submenu ?? []) {
		expect(row.action).toBeUndefined();
		expect(row.onClick).toBeTypeOf("function");
		expect(typeof row.id).toBe("string");
	}
});
