/** App menu: the four rows above Quit park page actions; no page handler is duplicated. */
import { expect, mock, test } from "bun:test";
import { ACTION_NAMES, buildMenu, toSpec, type MenuActions } from "./menu.ts";
import { clear, peek } from "./ui-state.ts";

function actions(): MenuActions {
	const table = {} as MenuActions;
	for (const name of ACTION_NAMES) table[name] = mock(() => true);
	return table;
}

const appBar = () => buildMenu(actions()).find((item) => item.id === "app");

test("the App leaf list is exactly the four rows plus Quit", () => {
	const rows = appBar()?.submenu ?? [];
	expect(rows.map((item) => [item.label, item.separator === true])).toEqual([
		["About perch", false],
		["Reload configuration", false],
		["Open logs folder", false],
		["", true],
		["Quit perch", false],
	]);
});

test("Reload configuration parks config.reload on the same page mailbox", async () => {
	clear();
	await appBar()?.submenu?.[1]?.onClick?.();
	expect(peek().map((item) => [item.action, item.args])).toEqual([["config.reload", undefined]]);
	clear();
});

test("About perch parks settings.open at the about section", async () => {
	clear();
	await appBar()?.submenu?.[0]?.onClick?.();
	expect(peek().map((item) => [item.action, item.args?.section])).toEqual([
		["settings.open", "about"],
	]);
	clear();
});

test("the App logs row reuses help.logs, not a second page action", async () => {
	clear();
	const tree = buildMenu(actions());
	const logs = ["app", "help"].map((id) =>
		tree.find((item) => item.id === id)?.submenu?.find((item) => item.label === "Open logs folder"),
	);
	expect(logs.map((row) => row?.id)).toEqual(["app.logs", "help.logs"]);
	for (const row of logs) await row?.onClick?.();
	expect(peek().map((item) => item.action)).toEqual(["help.logs", "help.logs"]);
	clear();
});

test("the separator crosses the bridge as data and carries no handler", () => {
	const app = toSpec(buildMenu(actions()))[0]?.submenu as Record<string, unknown>[];
	expect(app.map((row) => [row.label, row.separator === true])).toEqual([
		["About perch", false],
		["Reload configuration", false],
		["Open logs folder", false],
		["", true],
		["Quit perch", false],
	]);
	expect(JSON.stringify(app)).not.toContain("onClick");
});
