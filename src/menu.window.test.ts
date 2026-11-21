/** The Window bar parks a plugin op on the ui-state channel; the page owns the plugin call. */
import { expect, mock, test } from "bun:test";
import type { MenuActions } from "./menu.ts";
import { ACTION_NAMES, buildMenu, leaves } from "./menu.ts";
import { clear, peek } from "./ui-state.ts";

function actions(): MenuActions {
	const table = {} as MenuActions;
	for (const name of ACTION_NAMES) table[name] = mock(() => true);
	return table;
}

function windowRows() {
	return buildMenu(actions()).find((item) => item.id === "window")?.submenu ?? [];
}

test("the Window bar holds Minimize, Zoom and Close Window", () => {
	expect(buildMenu(actions()).find((item) => item.id === "window")?.label).toBe("Window");
	expect(windowRows().map((item) => item.label)).toEqual(["Minimize", "Zoom", "Close Window"]);
	expect(leaves(buildMenu(actions())).map((item) => item.label)).toContain("Close Window");
});

test("each Window row parks a window op with the matching plugin method name", async () => {
	clear();
	for (const row of windowRows()) await row.onClick?.();
	expect(peek().map((item) => [item.action, item.args?.op])).toEqual([
		["window", "minimize"],
		["window", "maximize"],
		["window", "close"],
	]);
	clear();
});

test("Window rows carry no backend action, only the page mailbox", () => {
	for (const row of windowRows()) {
		expect(row.action).toBeUndefined();
		expect(row.onClick).toBeTypeOf("function");
	}
});

test("the View menu's Toggle Fullscreen row parks a window fullscreen op", async () => {
	clear();
	const row = leaves(buildMenu(actions())).find((item) => item.label === "Toggle Fullscreen");
	expect(row).toBeDefined();
	await row?.onClick?.();
	expect(peek().map((item) => [item.action, item.args?.op])).toEqual([["window", "fullscreen"]]);
	clear();
});
