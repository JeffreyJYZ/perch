import { expect, test } from "bun:test";
import { mount as mountState } from "./state.js";
import { mount as mountTranscript } from "./transcript.js";
import { createCommander } from "./commands.js";
import { make, textOf, find, all } from "./test-dom.js";

function harness(backend = {}) {
	const listeners = new Set();
	const ctx = {
		subscribe(fn) {
			listeners.add(fn);
			return () => listeners.delete(fn);
		},
		emit(keys) {
			for (const fn of Array.from(listeners)) fn(keys);
		},
		state: null,
	};
	const state = mountState({}, ctx);
	state.set("activeId", "s1");
	const root = make("div");
	mountTranscript(root, ctx);
	const calls = [];
	const invoke = async (name, args) => {
		calls.push({ name, args });
		if (Object.prototype.hasOwnProperty.call(backend, name)) {
			const value = backend[name];
			return typeof value === "function" ? value(args) : value;
		}
		return undefined;
	};
	const notes = [];
	const command = createCommander({
		ctx,
		invoke,
		note: (text) => notes.push(text),
		controls: { poll: { clear() {}, stop() {}, wake() {}, cursorFor: () => 0 } },
		applyTheme() {},
		refreshSessions: async () => {},
		openSession: async () => {},
	});
	return { ctx, state, root, command, calls, notes };
}

async function withDoc(fn) {
	const prev = globalThis.document;
	globalThis.document = { createElement: make };
	try {
		await fn();
	} finally {
		globalThis.document = prev;
	}
}

test("the two overlay cases call their control once when present, nothing when absent", async () => {
	await withDoc(async () => {
		const h = harness();
		// Neither control is mounted: both cases are silent no-ops.
		await h.command("sessionSearch.open");
		await h.command("snippets.open");
		expect(h.calls.length).toBe(0);

		let searchCalls = 0;
		let snippetCalls = 0;
		h.ctx.sessionSearch = { open: () => searchCalls++ };
		h.ctx.snippets = { open: () => snippetCalls++ };
		await h.command("sessionSearch.open");
		await h.command("snippets.open");
		expect(searchCalls).toBe(1);
		expect(snippetCalls).toBe(1);
	});
});

test("a seeded session.new keeps the parked worktree and human title", async () => {
	await withDoc(async () => {
		const h = harness({
			"worktree.pick": { path: "/w/capture-1795581264389-57660" },
			"session.new": { id: "s9", title: "Capture walkthrough" },
		});
		// This is the exact payload state-tick forwards from screens.seeded(title).
		await h.command("session.new", { worktree: "/w/notes", title: "Capture walkthrough" });
		expect(h.calls.find((call) => call.name === "session.new")?.args).toEqual({
			worktree: "/w/notes",
			title: "Capture walkthrough",
		});
	});
});

test("an unsourced New session still asks the picker", async () => {
	await withDoc(async () => {
		const h = harness({ "worktree.pick": { path: "/w/person" }, "session.new": { id: "s2" } });
		await h.command("session.new");
		expect(h.calls).toEqual([
			{ name: "worktree.pick", args: undefined },
			{ name: "session.new", args: { worktree: "/w/person" } },
		]);
	});
});

test("mode.cycle applies the backend's saved view to the one settings state", async () => {
	await withDoc(async () => {
		const h = harness({ "mode.cycle": { mode: "plan", theme: "dark" } });
		await h.command("mode.cycle");
		expect(h.calls).toEqual([{ name: "mode.cycle", args: {} }]);
		expect(h.state.get("settings")).toEqual({ mode: "plan", theme: "dark" });
	});
});

test("a command's note reaches the transcript", async () => {
	await withDoc(async () => {
		const h = harness({ compact: { ok: true, text: "Folded 3 earlier messages" } });
		await h.command("command.run", { text: "/compact" });
		expect(textOf(find(h.root, "tr-command"))).toContain("Folded 3 earlier messages");
		expect(h.calls[0]).toEqual({ name: "compact", args: { id: "s1" } });
	});
});

test("a refusal is drawn verbatim, never rewrapped", async () => {
	await withDoc(async () => {
		const sentence = "the last finished turn wrote no files";
		const h = harness({ diff: { ok: false, reason: sentence } });
		await h.command("command.run", { text: "/diff" });
		const drawn = textOf(find(h.root, "tr-command"));
		expect(drawn).toBe("Command" + sentence);
		expect(drawn.includes("command failed")).toBe(false);
	});
});

test("an unknown command lists the real ones", async () => {
	await withDoc(async () => {
		const h = harness();
		await h.command("command.run", { text: "/frobnicate" });
		expect(textOf(find(h.root, "tr-command"))).toContain(
			'no command named "frobnicate"; try compact, undo, diff, rename or delete',
		);
		expect(h.calls.length).toBe(0);
	});
});

test("diff draws each file's diff in a block with its path above", async () => {
	await withDoc(async () => {
		const h = harness({
			diff: { ok: true, files: [{ path: "src/a.ts", diff: "+one\n-two" }] },
		});
		await h.command("command.run", { text: "/diff src/a.ts" });
		expect(textOf(find(h.root, "tr-command-path"))).toBe("src/a.ts");
		expect(textOf(find(h.root, "tr-command-diff"))).toContain("+one\n-two");
		expect(h.calls[0].args).toEqual({ id: "s1", path: "src/a.ts" });
	});
});

test("undo names every path it restored", async () => {
	await withDoc(async () => {
		const h = harness({
			undo: { ok: true, restored: ["a.txt", "b.txt"], removed: [], note: "restored a.txt, b.txt" },
		});
		await h.command("command.run", { text: "/undo" });
		const drawn = textOf(find(h.root, "tr-command"));
		expect(drawn).toContain("a.txt");
		expect(drawn).toContain("b.txt");
	});
});

test("rename and delete act on the active session and say what they did", async () => {
	await withDoc(async () => {
		const h = harness({ "session.rename": true, "session.delete": true });
		await h.command("command.run", { text: "/rename New title" });
		expect(h.calls[0].args).toEqual({ id: "s1", title: "New title" });
		expect(textOf(find(h.root, "tr-command"))).toContain('renamed session to "New title"');
		await h.command("command.run", { text: "/delete" });
		expect(h.calls[1]).toEqual({ name: "session.delete", args: { id: "s1" } });
		// Deleting the active session clears its transcript, then draws one note.
		expect(all(h.root, "tr-command").length).toBe(1);
		expect(textOf(find(h.root, "tr-command"))).toContain('deleted session "s1"');
	});
});

test("/import routes the path to session.import and the note names the new id", async () => {
	await withDoc(async () => {
		const h = harness({ "session.import": { ok: true, id: "20260101-000000-1" } });
		await h.command("command.run", { text: "/import /tmp/export.json" });
		expect(h.calls[0]).toEqual({
			name: "session.import",
			args: { path: "/tmp/export.json" },
		});
		expect(textOf(find(h.root, "tr-command"))).toContain('imported session "20260101-000000-1"');
	});
});

test("/ask draws the question and answer as one note that names no session", async () => {
	await withDoc(async () => {
		const h = harness({ ask: { ok: true, text: "Use the smaller model." } });
		await h.command("command.run", { text: "/ask Which model?" });
		expect(h.calls[0]).toEqual({ name: "ask", args: { id: "s1", text: "Which model?" } });
		const drawn = textOf(find(h.root, "tr-command"));
		expect(drawn).toContain("$ Which model?");
		expect(drawn).toContain("Use the smaller model.");
		expect(drawn.includes("s1")).toBe(false);
	});
});
