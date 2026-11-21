/** The Edit rows park mouse-only page edits above the two unchanged native Undo/Redo commands. */
import { expect, mock, test } from "bun:test";
import { ACTION_NAMES, buildMenu, type MenuActions } from "./menu.ts";
import { clear, take } from "./ui-state.ts";

function actions(): MenuActions {
	const table = {} as MenuActions;
	for (const name of ACTION_NAMES) table[name] = mock(() => true);
	return table;
}

function editRows() {
	return buildMenu(actions(), ["redo"]).find((item) => item.id === "edit")?.submenu ?? [];
}

test("Edit holds Cut, Copy, Delete and Select All above the kept Undo and Redo", () => {
	expect(editRows().map((row) => [row.label, row.id, row.accelerator])).toEqual([
		["Cut", "edit.cut", undefined],
		["Copy", "edit.copy", undefined],
		["Delete", "edit.delete", undefined],
		["Select All", "edit.selectAll", undefined],
		["Undo", "edit.undo", undefined],
		["Redo", "edit.redo", undefined],
	]);
});

test("no Edit leaf claims a keystroke WebKit owns for native editing", () => {
	const stolen = ["Cmd+Z", "Cmd+Shift+Z", "Cmd+X", "Cmd+C", "Cmd+V", "Cmd+A"];
	expect(editRows().filter((row) => stolen.includes(row.accelerator ?? ""))).toEqual([]);
	// The guard also covers the removed row: paste is the platform's own Cmd+V, not a page action.
	expect(editRows().some((row) => row.id === "edit.paste")).toBe(false);
});

test("Redo keeps its old gate; the four page rows do not depend on it", () => {
	const rows = buildMenu(actions(), []).find((item) => item.id === "edit")?.submenu ?? [];
	expect(rows.map((row) => row.id)).toEqual([
		"edit.cut",
		"edit.copy",
		"edit.delete",
		"edit.selectAll",
		"edit.undo",
	]);
});

test("each Edit page row parks exactly its own action; Undo and Redo stay native", async () => {
	for (const name of ["edit.cut", "edit.copy", "edit.delete", "edit.selectAll"]) {
		clear();
		const row = editRows().find((item) => item.id === name);
		await row?.onClick?.();
		expect(take().map((item) => item.action), `${name} parks itself`).toEqual([name]);
	}
	for (const name of ["edit.undo", "edit.redo"]) {
		clear();
		await editRows().find((item) => item.id === name)?.onClick?.();
		expect(take(), `${name} is not parked`).toEqual([]);
	}
	clear();
});
