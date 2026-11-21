/** Help rows: two park settings.open; Documentation / Open logs park their own page actions. */
import { expect, mock, test } from "bun:test";
import type { MenuActionName, MenuActions } from "./menu.ts";
import { ACTION_NAMES, buildMenu, leaves } from "./menu.ts";
import { clear, peek } from "./ui-state.ts";

function actions(): MenuActions {
	const table = {} as MenuActions;
	for (const name of ACTION_NAMES) table[name] = mock(() => true);
	return table;
}

test("the Help bar holds four rows, including Documentation and Open logs folder", () => {
	const tree = buildMenu(actions());
	const help = tree.find((item) => item.id === "help");
	expect(help?.label).toBe("Help");
	expect(help?.submenu?.map((item) => item.label)).toEqual([
		"Keyboard Shortcuts",
		"About perch",
		"Documentation",
		"Open logs folder",
	]);
	expect(leaves(tree).map((item) => item.label)).toContain("Open logs folder");
});

test("the first two Help rows park settings.open with their own section", async () => {
	clear();
	const tree = buildMenu(actions());
	const help = tree.find((item) => item.id === "help");
	for (const row of (help?.submenu ?? []).slice(0, 2)) await row.onClick?.();
	const parked = peek();
	expect(parked.map((item) => [item.action, item.args?.section])).toEqual([
		["settings.open", "keybinds"],
		["settings.open", "about"],
	]);
	clear();
});

test("Documentation and Open logs folder push help.docs and help.logs with no args", async () => {
	clear();
	const tree = buildMenu(actions());
	const help = tree.find((item) => item.id === "help");
	for (const row of (help?.submenu ?? []).slice(2)) await row.onClick?.();
	const parked = peek();
	expect(parked.map((item) => ({ action: item.action, args: item.args }))).toEqual([
		{ action: "help.docs", args: undefined },
		{ action: "help.logs", args: undefined },
	]);
	expect((help?.submenu ?? []).slice(2).map((row) => row.id)).toEqual(["help.docs", "help.logs"]);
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
