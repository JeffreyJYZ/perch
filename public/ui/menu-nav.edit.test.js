import { expect, test } from "bun:test";
import { createMenuNav } from "./menu-nav.js";

const NAMES = ["edit.cut", "edit.copy", "edit.delete", "edit.selectAll"];

test("every Edit row reaches one shared edit action runner", () => {
	const ran = [];
	const handler = createMenuNav({
		ctx: {},
		controls: {},
		openSession: () => {},
		editActions: { run: (name) => void ran.push(name) },
	});
	for (const name of NAMES) expect(handler(name), `${name} is handled`).toBe(true);
	expect(ran).toEqual(["cut", "copy", "delete", "selectAll"]);
});

test("paste is WebKit's own Cmd+V; no page handler claims it", () => {
	const ran = [];
	const handler = createMenuNav({
		ctx: {},
		controls: {},
		openSession: () => {},
		editActions: { run: (name) => void ran.push(name) },
	});
	expect(handler("edit.paste")).toBe(false);
	expect(ran).toEqual([]);
});

test("menu-nav leaves unknown actions alone", () => {
	const ran = [];
	const handler = createMenuNav({
		ctx: {},
		controls: {},
		openSession: () => {},
		editActions: { run: (name) => void ran.push(name) },
	});
	expect(handler("edit.undo")).toBe(false);
	expect(ran).toEqual([]);
});
