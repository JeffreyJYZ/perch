/** The Edit rows park page edits above the two unchanged native Undo/Redo commands. */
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

test("Edit holds Cut, Copy, Paste, Delete and Select All above the kept Undo and Redo", () => {
	expect(editRows().map((row) => [row.label, row.id, row.accelerator])).toEqual([
		["Cut", "edit.cut", "Cmd+X"],
		["Copy", "edit.copy", "Cmd+C"],
		["Paste", "edit.paste", "Cmd+V"],
		["Delete", "edit.delete", undefined],
		["Select All", "edit.selectAll", "Cmd+A"],
		["Undo", "edit.undo", "Cmd+Z"],
		["Redo", "edit.redo", "Cmd+Shift+Z"],
	]);
});

test("Redo keeps its old gate; the four page rows do not depend on it", () => {
	const rows = buildMenu(actions(), []).find((item) => item.id === "edit")?.submenu ?? [];
	expect(rows.map((row) => row.id)).toEqual([
		"edit.cut",
		"edit.copy",
		"edit.paste",
		"edit.delete",
		"edit.selectAll",
		"edit.undo",
	]);
});

test("each Edit page row parks exactly its own action; Undo and Redo stay native", async () => {
	for (const name of ["edit.cut", "edit.copy", "edit.paste", "edit.delete", "edit.selectAll"]) {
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
