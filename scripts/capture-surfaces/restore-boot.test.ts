/** The teardown restores boot-written files from a table, never from a live boot. */
import { expect, test } from "bun:test";
import {
	BOOT_WRITTEN_FILES,
	committedTable,
	installBootRestore,
	restoreBootFiles,
	type ExitHooks,
	type FileTable,
} from "./restore-boot.ts";

const BOOT = "public/theme-boot.js";
const STUB = "/* Inert stub. */\n";
const DIRTY = 'document.documentElement.setAttribute("data-theme", "light");\n';

function harness(table: FileTable, initial: Record<string, string>) {
	const disk = new Map(Object.entries(initial));
	const writes: Array<[string, string]> = [];
	const logs: string[] = [];
	const deps = {
		table,
		read: (path: string) => disk.get(path) ?? "",
		write: (path: string, contents: string) => {
			writes.push([path, contents]);
			disk.set(path, contents);
		},
		log: (line: string) => void logs.push(line),
	};
	return { deps, disk, writes, logs };
}

test("the boot-written file table names the tracked theme stub", () => {
	expect([...BOOT_WRITTEN_FILES]).toEqual([BOOT]);
});

test("an injected dirty copy is restored from the table", () => {
	const { deps, disk, writes, logs } = harness(new Map([[BOOT, STUB]]), { [BOOT]: DIRTY });
	expect(restoreBootFiles(deps)).toBe(1);
	expect(disk.get(BOOT)).toBe(STUB);
	expect(writes).toEqual([[BOOT, STUB]]);
	expect(logs).toEqual(["restored 1 boot-written file(s) to committed content"]);
});

test("a clean copy is left alone and logs nothing", () => {
	const { deps, disk, writes, logs } = harness(new Map([[BOOT, STUB]]), { [BOOT]: STUB });
	expect(restoreBootFiles(deps)).toBe(0);
	expect(disk.get(BOOT)).toBe(STUB);
	expect(writes).toEqual([]);
	expect(logs).toEqual([]);
});

test("every dirty file in a table of several is restored, clean ones are not", () => {
	const other = "public/second-boot.js";
	const table = new Map([
		[BOOT, STUB],
		[other, "// second stub\n"],
	]);
	const { deps, disk, writes, logs } = harness(table, {
		[BOOT]: DIRTY,
		[other]: "// second stub\n",
	});
	expect(restoreBootFiles(deps)).toBe(1);
	expect(writes).toEqual([[BOOT, STUB]]);
	expect(disk.get(other)).toBe("// second stub\n");
	expect(logs).toHaveLength(1);
});

test("two dirty files log one non-zero count, not one line each", () => {
	const other = "public/second-boot.js";
	const { deps, writes, logs } = harness(
		new Map([
			[BOOT, STUB],
			[other, "// second stub\n"],
		]),
		{ [BOOT]: DIRTY, [other]: "// dev override\n" },
	);
	expect(restoreBootFiles(deps)).toBe(2);
	expect(writes).toHaveLength(2);
	expect(logs).toEqual(["restored 2 boot-written file(s) to committed content"]);
});

test("a second teardown is a no-op because the copy is now clean", () => {
	const state = harness(new Map([[BOOT, STUB]]), { [BOOT]: DIRTY });
	expect(restoreBootFiles(state.deps)).toBe(1);
	expect(restoreBootFiles(state.deps)).toBe(0);
	expect(state.writes).toHaveLength(1);
	expect(state.logs).toHaveLength(1);
});

test("the real table comes from git HEAD, not a hand-written constant", () => {
	const blob = Bun.spawnSync(["git", "show", "HEAD:public/theme-boot.js"], {
		cwd: import.meta.dir + "/../..",
		stdout: "pipe",
	});
	expect(committedTable().get(BOOT)).toBe(new TextDecoder().decode(blob.stdout));
});

function exitHarness() {
	const handlers = new Map<string, () => void>();
	const exits: number[] = [];
	const hooks: ExitHooks = {
		once: (event, handler) => void handlers.set(event, handler),
		on: (event, handler) => void handlers.set(event, () => handler(undefined)),
		exit: (code) => void exits.push(code),
	};
	return { hooks, handlers, exits };
}

test("the success path restores once even when the teardown is called twice", () => {
	let calls = 0;
	const { hooks, exits } = exitHarness();
	const finish = installBootRestore(() => void (calls += 1), hooks);
	finish();
	finish();
	expect(calls).toBe(1);
	expect(exits).toEqual([]);
});

test.each([
	["SIGINT", 130],
	["SIGTERM", 143],
] as const)("an interrupted run restores on %s and exits %i", (signal, code) => {
	let calls = 0;
	const { hooks, handlers, exits } = exitHarness();
	const finish = installBootRestore(() => void (calls += 1), hooks);
	handlers.get(signal)!();
	finish();
	expect(calls).toBe(1);
	expect(exits).toEqual([code]);
});

test("an unhandled rejection restores before exiting 1", () => {
	let calls = 0;
	const { hooks, handlers, exits } = exitHarness();
	installBootRestore(() => void (calls += 1), hooks);
	const original = console.error;
	console.error = () => {};
	try {
		handlers.get("unhandledRejection")!();
	} finally {
		console.error = original;
	}
	expect(calls).toBe(1);
	expect(exits).toEqual([1]);
});
