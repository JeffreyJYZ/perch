/** The native Go rows park actions; the page's nav handler must drive the one shared cycle. */
import { expect, mock, test } from "bun:test";
import { createMenuNav, cycle, cycleUnread } from "../public/ui/menu-nav.js";
import { nextProject } from "../public/ui/cycle.js";
import { DEFAULT_CHORDS } from "../public/ui/keymap-catalog.js";
import { ACTION_NAMES, buildMenu, leaves, type MenuActions } from "./menu.ts";

function actions(): MenuActions {
	const table = {} as MenuActions;
	for (const name of ACTION_NAMES) table[name] = mock(() => true);
	return table;
}

function nav() {
	const commands: [string, unknown][] = [];
	const history: string[] = [];
	const sessions = [
		{ id: "s1", title: "One" },
		{ id: "s2", title: "Two" },
	];
	const ctx = {
		state: {
			get(key: string) {
				if (key === "sessions") return sessions;
				if (key === "activeId") return "s1";
				return undefined;
			},
		},
		command: (name: string, payload?: unknown) => void commands.push([name, payload]),
		invoke: async (name: string) => (name === "unread.list" ? { s2: 2 } : undefined),
	};
	const handler = createMenuNav({
		ctx,
		controls: {
			history: {
				back: () => void history.push("back"),
				forward: () => void history.push("forward"),
			},
		},
		openSession: () => {},
	});
	return { commands, history, ctx, handler };
}

function goRows() {
	const go = buildMenu(actions()).find((item) => item.id === "go");
	return go?.submenu ?? [];
}

test("every Go row parks one of the eight page actions the nav handler answers", () => {
	expect(goRows().map((row) => row.id)).toEqual([
		"session.back",
		"session.forward",
		"session.next",
		"session.previous",
		"session.nextUnread",
		"session.previousUnread",
		"session.nextProject",
		"session.previousProject",
	]);
});

test("each Go session row's parked action calls the shared cycle, not a copy", async () => {
	for (const id of ["session.next", "session.previous", "session.nextUnread", "session.previousUnread"]) {
		const row = goRows().find((item) => item.id === id);
		expect(row, `row ${id} exists`).toBeDefined();
		const h = nav();
		expect(h.handler(row!.id), `${id} is answered by the nav handler`).toBe(true);
		await Bun.sleep(0);
		const direct = nav();
		if (id === "session.next") cycle(direct.ctx, 1);
		if (id === "session.previous") cycle(direct.ctx, -1);
		if (id === "session.nextUnread") await cycleUnread(direct.ctx, 1);
		if (id === "session.previousUnread") await cycleUnread(direct.ctx, -1);
		expect(h.commands, `${id} drives the same cycle as the chord`).toEqual(direct.commands);
	}
});

test("the Go project rows call the shared nextProject action", async () => {
	for (const [id, direction] of [["session.nextProject", 1], ["session.previousProject", -1]] as const) {
		const row = goRows().find((item) => item.id === id);
		expect(row, `row ${id} exists`).toBeDefined();
		const h = nav();
		expect(h.handler(row!.id), `${id} is answered by the nav handler`).toBe(true);
		await Bun.sleep(0);
		const direct = nav();
		nextProject(direct.ctx, direction);
		expect(h.commands, `${id} drives the same project cycle as the chord`).toEqual(direct.commands);
	}
});

test("Back and Forward rows drive the existing controls.history", () => {
	for (const [id, expected] of [["session.back", "back"], ["session.forward", "forward"]] as const) {
		const row = goRows().find((item) => item.id === id);
		expect(row).toBeDefined();
		const h = nav();
		expect(h.handler(row!.id)).toBe(true);
		expect(h.history).toEqual([expected]);
		expect(h.commands).toEqual([]);
	}
});

test("no Go row carries an accelerator, the chord is the one keyboard route", () => {
  for (const row of goRows()) {
    expect(row.accelerator, `${row.label} states no accelerator`).toBeUndefined();
  }
});

// A row may state a chord it owns (Cmd+, sets settings, Cmd+F searches, Cmd+W closes a tab).
// What it may not do is duplicate another row's accelerator or a chord belonging elsewhere.
const OWNED_CHORD: Record<string, string> = {
  "Cmd+N": "newSession",
  "Cmd+,": "settings",
  "Cmd+F": "search",
  "Cmd+W": "closeTab",
  "Cmd+0": "zoomReset",
};

test("no menu accelerator duplicates a default chord it does not own", () => {
  const seen = new Map<string, string>();
  for (const row of leaves(buildMenu(actions()))) {
    if (!row.accelerator) continue;
    const chord = row.accelerator.replace(/^Cmd\+/, "mod+").toLowerCase();
    const earlier = seen.get(chord);
    expect(earlier, `${row.label} duplicates ${earlier}'s accelerator`).toBeUndefined();
    seen.set(chord, row.label);
    for (const [name, value] of Object.entries(DEFAULT_CHORDS)) {
      if (value === chord) {
        expect(name, `${row.label} owns the ${name} chord it states`).toBe(OWNED_CHORD[row.accelerator]);
      }
    }
  }
});

test("no File or Go row is left without a handler; New Session has one home", () => {
	const tree = buildMenu(actions());
	const file = tree.find((item) => item.id === "file");
	for (const item of [...(file?.submenu ?? []), ...goRows()]) {
		expect(item.onClick, `${item.label} has a handler`).toBeTypeOf("function");
	}
	expect(leaves(tree).filter((item) => item.label === "New Session")).toHaveLength(1);
});
