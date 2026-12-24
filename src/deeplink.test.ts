/** Link shapes park one ui-state action each; the new-window row carries the id in its url. */
import { afterEach, beforeEach, expect, mock, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { MenuAdapter } from "crust/plugin";
import { enqueuePerchLink, parsePerchLink } from "./deeplink.ts";
import { ACTION_NAMES, installMenu, type MenuActions } from "./menu.ts";
import { resetDataDir, setDataDir } from "./store/paths.ts";
import * as sessions from "./store/session.ts";
import { clear, peek } from "./ui-state.ts";

type Row = { id?: string; label?: string; submenu?: Row[] };
let dir: string;
let warns: string[];

beforeEach(() => {
	dir = mkdtempSync(join(tmpdir(), "perch-link-"));
	setDataDir(dir);
	clear();
	warns = [];
});
afterEach(() => {
	resetDataDir();
	rmSync(dir, { recursive: true, force: true });
});

test("both link shapes parse into their target", () => {
	expect(parsePerchLink("perch://session/abc-123", (line) => warns.push(line))).toEqual({
		kind: "session",
		id: "abc-123",
	});
	expect(parsePerchLink("perch://new?worktree=%2Ftmp%2Fmy%20repo", (line) => warns.push(line))).toEqual({
		kind: "new",
		worktree: "/tmp/my repo",
	});
	expect(warns).toEqual([]);
});

test("a malformed link warns once and parks nothing", () => {
	const enqueue = mock(() => undefined);
	for (const bad of ["https://session/abc", "perch://session/", "perch://unknown/x", "nonsense"]) {
		expect(enqueuePerchLink(bad, enqueue, (line) => warns.push(line))).toBeNull();
	}
	expect(enqueue).not.toHaveBeenCalled();
	expect(warns).toHaveLength(4);
});

test("a session link parks session.open with exactly the id", () => {
	const enqueue = mock((_action: string, _args?: Record<string, unknown>) => undefined);
	expect(enqueuePerchLink("perch://session/s-9", enqueue, (line) => warns.push(line))).toEqual({
		kind: "session",
		id: "s-9",
	});
	expect(enqueue.mock.calls).toEqual([["session.open", { id: "s-9" }]]);
});

test("a new link parks session.new with the worktree", () => {
	const enqueue = mock((_action: string, _args?: Record<string, unknown>) => undefined);
	enqueuePerchLink("perch://new?worktree=/work/here", enqueue, (line) => warns.push(line));
	expect(enqueue.mock.calls).toEqual([["session.new", { worktree: "/work/here" }]]);
});

test("Open Session in New Window parks window.create with the id in the url", async () => {
	const meta = sessions.create("/work/link", "a session");
	const table = {} as MenuActions;
	for (const name of ACTION_NAMES) table[name] = mock(() => true);
	let installed: Row[] = [];
	let select: ((id: string) => void) | undefined;
	const adapter: MenuAdapter = {
		setAppMenu(items) {
			installed = items as unknown as Row[];
		},
		showContext() {},
		reset() {},
		onSelect(handler) {
			select = handler;
			return () => {
				select = undefined;
			};
		},
	};
	installMenu({ adapter, actions: table });
	const row = installed.find((item) => item.id === "session")?.submenu?.find(
		(item) => item.label === "Open Session in New Window",
	);
	expect(row?.id).toBe("session.openInNewWindow");
	select?.(row?.id ?? "");
	await Bun.sleep(0);
	const pending = peek();
	expect(pending).toHaveLength(1);
	expect(pending[0]?.action).toBe("window.create");
	const args = pending[0]?.args as { label?: string; title?: string; url?: string };
	expect(args.url).toBe(`/?session=${encodeURIComponent(meta.id)}`);
	expect(args.url).toContain(meta.id);
	expect(args.label).toContain(meta.id.replace(/[^A-Za-z0-9_-]/g, "_").slice(0, 40));
	expect(args.title).toContain(meta.id);
});
