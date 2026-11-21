import { expect, test } from "bun:test";
import { createEditActions, editTarget } from "./edit-actions.js";

function rig({
	active = null,
	selection = null,
	text = "clipboard text",
	fail = false,
	refuse = false,
} = {}) {
	const calls = [];
	const logs = [];
	const doc = {
		activeElement: active,
		getSelection: () => selection,
		execCommand: (command, ...rest) => {
			calls.push([command, ...rest]);
			return !refuse;
		},
	};
	const nav = {
		clipboard: {
			readText: async () => {
				if (fail) throw new Error("denied");
				return text;
			},
		},
	};
	const edit = createEditActions({ doc, nav, log: (line) => logs.push(line) });
	return { edit, calls, logs };
}

function textarea() {
	return { tagName: "TEXTAREA", value: "hello", selectionStart: 1, selectionEnd: 5, focus() {} };
}

test("copy on a textarea with a selection calls execCommand(\"copy\") once", () => {
	const area = textarea();
	const { edit, calls } = rig({ active: area });
	edit.copy();
	expect(calls).toEqual([["copy"]]);
});

test("selectAll with nothing focused does nothing", () => {
	const { edit, calls, logs } = rig();
	edit.run("selectAll");
	// The assertion the brief asks for: no editable, no selection, no command and no note.
	expect(calls).toEqual([]);
	expect(logs).toEqual([]);
});

test("paste inserts clipboard text through execCommand(\"insertText\")", async () => {
	const area = textarea();
	const { edit, calls } = rig({ active: area, text: "pasted" });
	await edit.paste();
	expect(calls).toEqual([["insertText", false, "pasted"]]);
	expect(area.value).toBe("hello");
});

test("a rejected clipboard read logs one line and leaves the value unchanged", async () => {
	const area = textarea();
	const { edit, calls, logs } = rig({ active: area, fail: true });
	await edit.paste();
	expect(logs).toHaveLength(1);
	expect(area.value).toBe("hello");
	expect(calls).toEqual([]);
});

test("a live transcript selection is the fallback target for copy", () => {
	const selection = { isCollapsed: false, toString: () => "selected transcript" };
	const { edit, calls } = rig({ selection });
	edit.copy();
	expect(calls).toEqual([["copy"]]);
});

test("cut and selectAll share the same target guard as copy", () => {
	const { edit, calls } = rig();
	edit.cut();
	edit.selectAll();
	expect(calls).toEqual([]);
	const area = textarea();
	const live = rig({ active: area });
	live.edit.cut();
	live.edit.selectAll();
	expect(live.calls).toEqual([["cut"], ["selectAll"]]);
});

test("only a real editable counts: contenteditable=false and plain divs are not targets", () => {
	const doc = { getSelection: () => null };
	expect(editTarget(doc, { tagName: "DIV", getAttribute: () => "false" }, null)).toEqual({
		editable: null,
		selection: null,
	});
	const ce = { tagName: "DIV", getAttribute: (key) => (key === "contenteditable" ? "true" : null) };
	expect(editTarget(doc, ce, null).editable).toBe(ce);
});

test("a collapsed or empty selection is not a target", () => {
	const doc = { getSelection: () => null };
	expect(editTarget(doc, null, { isCollapsed: true, toString: () => "x" }).selection).toBeNull();
	expect(editTarget(doc, null, { isCollapsed: false, toString: () => "   " }).selection).toBeNull();
});

test("a selected range in a textarea is deleted with execCommand(\"delete\")", () => {
	const area = textarea();
	const { edit, calls } = rig({ active: area });
	edit.delete();
	expect(calls).toEqual([["delete"]]);
});

test("a collapsed caret does nothing at all: calls == [] and no note", () => {
	const caret = { ...textarea(), selectionStart: 3, selectionEnd: 3 };
	const { edit, calls, logs } = rig({ active: caret });
	edit.run("delete");
	// The assertion the brief asks for: a collapsed caret is never a Backspace.
	expect(calls).toEqual([]);
	expect(logs).toEqual([]);
});

test("a live transcript selection is deleted too", () => {
	const selection = { isCollapsed: false, toString: () => "selected transcript" };
	const { edit, calls } = rig({ selection });
	edit.delete();
	expect(calls).toEqual([["delete"]]);
});

test("a refused delete is one console line, never a second write", () => {
	const area = textarea();
	const { edit, calls, logs } = rig({ active: area, refuse: true });
	edit.delete();
	expect(calls).toEqual([["delete"]]);
	expect(logs).toHaveLength(1);
	expect(logs[0]).toContain("edit.delete");
});

test("an execCommand refusal is one console line, never a second write", () => {
	const area = textarea();
	const logs = [];
	const doc = { execCommand: () => false };
	const edit = createEditActions({ doc, active: area, log: (line) => logs.push(line) });
	edit.copy();
	expect(logs).toHaveLength(1);
	expect(logs[0]).toContain("edit.copy");
});
