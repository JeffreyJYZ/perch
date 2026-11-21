// The measured boot: session.new succeeded, then the restore reopened the old session, the
// prompt landed in the old journal and the header showed the new id. These drive the real
// boot seam with a fake bridge: no app launch, no cursor, no network.
import { expect, test } from "bun:test";
import { all, find, textOf } from "./test-dom.js";
import { harness } from "./app.harness.js";

globalThis.__PERCH_NO_BOOT__ = true;
const { boot } = await import("./app.js");
globalThis.__PERCH_NO_BOOT__ = false;

const OLD = { id: "20261121-185102-1", title: "Old session", worktree: "/w/old" };
const NEW = { id: "20261121-190000-2", title: "New session", worktree: "/w/new" };
const ENOENT =
	"branch list failed: git could not start: ENOENT: no such file or directory, posix_spawn 'git'";

function rig(sessions, over = {}) {
	const h = harness({ sessions });
	const base = globalThis.window.crust.invoke;
	globalThis.window.crust.invoke = async (command, args) => {
		if (over[command]) return over[command](args);
		if (command === "session.open") return { items: [], queue: [] };
		if (command === "poll") return { cursor: 0 };
		return base(command, args);
	};
	return h;
}

function rowFor(h, title) {
	return all(h.nodes.sidebar, "session-title").find((node) => node.textContent === title);
}

test("a restore that resolves after New session leaves the header and the prompt on the new id", async () => {
	const h = rig([OLD, NEW]);
	let release;
	const parked = new Promise((resolve) => {
		release = resolve;
	});
	const opened = [];
	const base = globalThis.window.crust.invoke;
	globalThis.window.crust.invoke = async (command, args) => {
		if (command === "session.open") {
			opened.push(args.id);
			if (args.id === OLD.id) await parked; // the restore's answer lands last
			return { items: [], queue: [] };
		}
		if (command === "poll") return { cursor: 0 };
		return base(command, args);
	};
	try {
		const booted = boot();
		await Bun.sleep(0);
		rowFor(h, NEW.title).click(); // the person switches while the restore is in flight
		await Bun.sleep(0);
		release();
		await booted;
		await Bun.sleep(0);
		expect(opened).toEqual([OLD.id, NEW.id]);
		expect(h.nodes["session-title"].textContent).toBe(NEW.title);
		expect(h.nodes["session-meta"].textContent).toContain("/w/new");
		const polls = h.calls.filter(([ns, name]) => ns === "app.invoke" && name === "poll");
		expect(polls.every(([, , args]) => args.id === NEW.id)).toBe(true);

		const input = find(h.nodes.composer, "composer-input");
		input.value = "hello from the new session";
		find(h.nodes.composer, "composer").fire("submit");
		await Bun.sleep(0);
		const prompt = h.calls.find(([ns, name]) => ns === "app.invoke" && name === "prompt");
		expect(prompt[2]).toEqual({ id: NEW.id, text: "hello from the new session" });
	} finally {
		h.restore();
	}
});

test("a failed background refresh writes one status line and no transcript note", async () => {
	const h = rig([OLD], {
		"worktree.branch": () => {
			throw new Error(ENOENT);
		},
	});
	try {
		await boot();
		await Bun.sleep(0);
		expect(all(h.nodes.transcript, "tr-note")).toHaveLength(0);
		expect(h.nodes.banner.textContent).toBe(`worktree.branch refused: ${ENOENT}`);
	} finally {
		h.restore();
	}
});

test("a failed user action keeps its transcript note", async () => {
	const refusal = 'refusing to export session to a file that already exists: "/data/s1.md"';
	const h = rig([OLD], {
		"session.export": () => {
			throw new Error(refusal);
		},
	});
	try {
		await boot();
		await Bun.sleep(0);
		find(h.nodes["session-meta"].parent, "session-export").click();
		await Bun.sleep(0);
		const notes = all(h.nodes.transcript, "tr-note");
		expect(notes).toHaveLength(1);
		expect(textOf(find(notes[0], "tr-note-text"))).toBe(`session.export refused: ${refusal}`);
		expect(h.nodes.banner.textContent).toBe(`session.export refused: ${refusal}`);
	} finally {
		h.restore();
	}
});
