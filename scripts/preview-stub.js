/**
 * Preview bridge. A classic script: it installs window.crust synchronously, before the deferred
 * module scripts in public/index.html (theme.js, then app.js) run. Every command in the contract
 * answers with fixture data; nothing here touches the network or a real backend.
 *
 * The fixtures mirror src/protocol.ts: SessionMeta, Item, Settings, ModelInfo, Poll, jobs and
 * schedule entries. session.list / session.open / poll share one in-memory transcript per session,
 * so opening a session and polling it never disagree about items or cursors.
 */
(() => {
	"use strict";

	const now = Date.now();
	const HOUR = 3_600_000;
	const MIN = 60_000;

	const sessions = [
		{
			id: "20261120-091500-1",
			title: "Fix poll cursor after reload",
			worktree: "~/dev/apps/perch-crust",
			model: "openrouter/stealth/crouton-alpha",
			createdAt: now - 2 * HOUR,
			updatedAt: now - 8 * MIN,
		},
		{
			id: "20261119-164200-2",
			title: "Review transcript palette",
			worktree: "~/dev/apps/perch-crust",
			model: "opencode-go/deepseek-v4.1-flash",
			createdAt: now - 20 * HOUR,
			updatedAt: now - 19 * HOUR,
		},
		{
			id: "20261118-113000-1",
			title: "Wire background jobs panel",
			worktree: "~/dev/apps/perch-crust",
			model: "openrouter/stealth/crouton-alpha",
			createdAt: now - 48 * HOUR,
			updatedAt: now - 47 * HOUR,
		},
		{
			id: "20261117-145700-3",
			title: "Schedule daily digest",
			worktree: "~/dev/rdm/perch-notes",
			model: "opencode-go/beam-free",
			createdAt: now - 72 * HOUR,
			updatedAt: now - 70 * HOUR,
		},
	];

	// Twelve items: user and assistant prose, a reasoning disclosure, a tool card whose preview is
	// a unified diff, an assistant message with a fenced diff block, and a transcript note.
	const DIFF = [
		"--- a/public/ui/app.js",
		"+++ b/public/ui/app.js",
		"@@ -92,7 +92,8 @@ async function openSession(id) {",
		"-	const at = tail?.cursor ?? 0;",
		"+	const at = Math.max(stored, tail?.cursor ?? 0);",
		" 	ctx.state.reset(opened.items ?? [], at);",
	].join("\n");

	const transcript = [
		{ kind: "user", text: "The poll loop redraws after a reload. Can you find where the cursor gets lost?" },
		{
			kind: "assistant",
			text: "I'll trace boot from `session.open` to the first poll and check how the cursor is seeded.",
		},
		{
			kind: "tool",
			id: "call-trace-1",
			name: "read",
			status: "ok",
			target: "public/ui/app.js",
			output: "Read 214 lines · openSession at line 84 · first poll at line 95",
		},
		{
			kind: "assistant",
			text: "The tail poll asks with `Number.MAX_SAFE_INTEGER` and seeds the loop from `tail.cursor`. That part is right.",
		},
		{
			kind: "reasoning",
			text: "Check whether `state.reset()` clears the streaming owners before the first live event. A stale owner would append into an old item.",
		},
		{
			kind: "tool",
			id: "call-trace-2",
			name: "bash",
			status: "ok",
			target: "bun test public/ui/poll.test.js",
			preview: DIFF,
			output: "6 pass, 0 fail in 412 ms",
		},
		{
			kind: "assistant",
			text:
				"Found it. The stored cursor was ignored when the tail was older. Here is the fix:\n\n" +
				"```diff\n" +
				DIFF +
				"\n```",
		},
		{ kind: "note", text: "Reminder: seq is per session, not per turn. Do not reuse a cursor across folders." },
		{ kind: "user", text: "Nice. Does the transcript clear when I switch to another session?" },
		{
			kind: "assistant",
			text:
				"Yes. `session.open` hands back a fresh item list and `state.reset` replaces the view.\n\n" +
				"- each session keeps its own cursor in sessionStorage\n" +
				"- the poll loop restarts on the new id\n" +
				"- the old events stay in their own log",
		},
		{
			kind: "tool",
			id: "call-trace-3",
			name: "bash",
			status: "ok",
			target: "bun test",
			output: "218 pass, 0 fail, 3 skipped",
		},
		{ kind: "assistant", text: "All poll tests pass. Reload now resumes at the last event the page saw." },
	];

	// One transcript per session, built lazily. The first is the full twelve items; the others are
	// consistent prefixes so switching sessions still shows real content with matching cursors.
	const transcripts = new Map();
	function stateFor(id) {
		let state = transcripts.get(id);
		if (state) return state;
		const index = sessions.findIndex((session) => session.id === id);
		const items =
			index === 0
				? transcript.map((item) => ({ ...item }))
				: transcript.slice(0, [0, 4, 6, 8][index] ?? 4).map((item) => ({ ...item }));
		const events = items.map((item, i) => ({
			seq: i + 1,
			at: now - (items.length - i) * 1000,
			type: "item",
			item,
		}));
		events.push({
			seq: events.length + 1,
			at: now,
			type: "usage",
			usage: {
				input: 4820,
				cacheRead: 132400,
				output: 1120,
				prompt: 137220,
				contextWindow: 200000,
				percent: 69,
				cost: 0.0042,
			},
		});
		events.push({ seq: events.length + 1, at: now, type: "status", turn: "idle" });
		state = { items, events };
		transcripts.set(id, state);
		return state;
	}
	const lastSeq = (id) => {
		const events = stateFor(id).events;
		return events.length ? events[events.length - 1].seq : 0;
	};
	// The page replays `items` from session.open; the tail poll must hand back that count, not the
	// trailing usage/status seq, or the cost meter would never receive its event.
	const replayCursor = (id) => stateFor(id).items.length;
	function appendEvent(id, event) {
		const state = stateFor(id);
		const seq = lastSeq(id) + 1;
		state.events.push({ ...event, seq, at: now });
		if (event.type === "item") state.items.push(event.item);
		return seq;
	}

	const settings = {
		baseUrl: "https://openrouter.ai/api/v1",
		model: "openrouter/stealth/crouton-alpha",
		theme: "dark",
		accent: "green",
		keyStored: true,
		fontSize: 13,
		server: false,
		keybinds: {
			chords: { settings: "mod+,", search: "mod+f", palette: "mod+k", newSession: "" },
			refusals: [],
		},
	};

	const models = [
		{
			id: "openrouter/stealth/crouton-alpha",
			name: "Crouton Alpha",
			context: 262144,
			pricing: { prompt: 0, completion: 0 },
			vision: false,
		},
		{
			id: "openrouter/anthropic/claude-sonnet-4.5",
			name: "Claude Sonnet 4.5",
			context: 200000,
			pricing: { prompt: 0.000003, completion: 0.000015 },
			vision: true,
		},
		{
			id: "openrouter/deepseek/deepseek-v4.1-flash",
			name: "DeepSeek V4.1 Flash",
			context: 128000,
			pricing: { prompt: 0.00000015, completion: 0.0000006 },
			vision: false,
		},
	];

	const unread = Object.fromEntries(sessions.map((session) => [session.id, 0]));
	unread[sessions[1].id] = 2;
	unread[sessions[3].id] = 5;

	let jobs = [
		{
			id: "job-1",
			command: "bun test src/agent/loop.test.ts",
			startedAt: now - 42_000,
			running: true,
		},
		{
			id: "job-2",
			command: "git status --short",
			startedAt: now - 180_000,
			running: false,
			exitCode: 0,
		},
	];

	let schedule = [
		{
			id: "sched-1",
			session: sessions[0].id,
			prompt: "Check the overnight build and post a summary",
			dueAt: now + 12 * MIN,
		},
	];

	const text = (args, key) => (typeof args?.[key] === "string" ? args[key] : "");

	const handlers = {
		"session.list": () => sessions.map((session) => ({ ...session })),
		"session.new": (args) => {
			const worktree = text(args, "worktree") || "~/dev/apps/perch-crust";
			const meta = {
				id: `preview-${sessions.length + 1}`,
				title: worktree.split("/").pop() || "New session",
				worktree,
				model: settings.model,
				createdAt: Date.now(),
				updatedAt: Date.now(),
			};
			sessions.unshift(meta);
			unread[meta.id] = 0;
			stateFor(meta.id);
			return { ...meta };
		},
		"session.open": (args) => {
			const id = text(args, "id") || sessions[0].id;
			const meta = sessions.find((session) => session.id === id) ?? sessions[0];
			const usage = stateFor(meta.id).events.find((event) => event.type === "usage")?.usage;
			return {
				meta: { ...meta },
				items: stateFor(meta.id).items.map((item) => ({ ...item })),
				...(usage ? { usage } : {}),
			};
		},
		"session.rename": (args) => {
			const meta = sessions.find((session) => session.id === text(args, "id"));
			if (meta && text(args, "title")) meta.title = text(args, "title");
			return true;
		},
		"session.delete": (args) => {
			const id = text(args, "id");
			const at = sessions.findIndex((session) => session.id === id);
			if (at >= 0) sessions.splice(at, 1);
			transcripts.delete(id);
			delete unread[id];
			return true;
		},
		"session.export": (args) => ({
			ok: true,
			path: `${text(args, "id") || sessions[0].id}.${text(args, "format") || "markdown"}`,
		}),
		"session.stats": () => ({
			turns: 12,
			toolCalls: { read: 4, bash: 2, edit: 1 },
			failedCalls: 0,
			tokensIn: 148_340,
			tokensOut: 9_820,
			firstAt: Date.now() - 86_400_000,
			lastAt: Date.now(),
		}),
		"ui.state": () => ({ fontSize: settings.fontSize, theme: settings.theme, accent: settings.accent, pending: [] }),
		"file.list": (args) => {
			const at = text(args, "path") || ".";
			if (at !== ".") {
				return {
					path: at,
					entries: [
						{ name: "app.js", kind: "file", size: 5_820 },
						{ name: "index.html", kind: "file", size: 1_240 },
					],
				};
			}
			return {
				path: ".",
				entries: [
					{ name: "public", kind: "dir", size: 0 },
					{ name: "src", kind: "dir", size: 0 },
					{ name: "docs", kind: "dir", size: 0 },
					{ name: "main.ts", kind: "file", size: 4_210 },
					{ name: "package.json", kind: "file", size: 812 },
				],
			};
		},
		"file.read": (args) => ({
			path: text(args, "path") || "main.ts",
			text: [
				'import { app } from "crust";',
				"",
				"// A preview file, served by the stub so the viewer has real text to draw.",
				'app.command("ping", () => "pong");',
				"",
				"await app.run();",
			].join("\n"),
			bytes: 168,
			truncated: false,
		}),
		"logging.tail": () => ({
			records: [
				{ ts: new Date().toISOString(), level: "info", source: "app", event: "app.log", msg: "boot start" },
				{ ts: new Date().toISOString(), level: "debug", source: "bridge", event: "bridge.invoke", msg: "main app.session.list ok in 0.4 ms" },
				{ ts: new Date().toISOString(), level: "info", source: "app", event: "app.log", msg: "dispatch session.open ok" },
				{ ts: new Date().toISOString(), level: "warn", source: "app", event: "app.log", msg: "provider 429; retrying in 2s" },
			],
		}),
		"session.move": (args) => {
			const meta = sessions.find((session) => session.id === text(args, "id"));
			if (meta && text(args, "worktree")) meta.worktree = text(args, "worktree");
			return meta ? { ...meta } : undefined;
		},
		prompt: (args) => {
			const id = text(args, "id") || sessions[0].id;
			const prompt = text(args, "text");
			appendEvent(id, { type: "item", item: { kind: "user", text: prompt } });
			appendEvent(id, {
				type: "item",
				item: { kind: "assistant", text: "Preview reply — no backend is connected, so this turn is fixture data." },
			});
			appendEvent(id, { type: "status", turn: "idle" });
			unread[id] = 0;
			return true;
		},
		cancel: () => true,
		poll: (args) => {
			const id = text(args, "id") || sessions[0].id;
			const cursor = args?.cursor;
			const from = typeof cursor === "number" && Number.isFinite(cursor) ? Math.max(0, Math.floor(cursor)) : 0;
			// The reload probe asks for the tail only; never replay drawn history into state.reset.
			if (from >= Number.MAX_SAFE_INTEGER - 1) return { cursor: replayCursor(id), events: [] };
			const events = stateFor(id).events.filter((event) => event.seq > from);
			return { cursor: Math.max(from, lastSeq(id)), events };
		},
		"permission.answer": () => true,
		"settings.get": () => ({ ...settings, keybinds: { ...settings.keybinds } }),
		"settings.save": (args) => {
			if (text(args, "baseUrl")) settings.baseUrl = text(args, "baseUrl");
			if (text(args, "model")) settings.model = text(args, "model");
			if (args?.theme === "dark" || args?.theme === "light") settings.theme = args.theme;
			if (["indigo", "teal", "amber", "green", "violet", "system"].includes(args?.accent))
				settings.accent = args.accent;
			if (typeof args?.fontSize === "number") settings.fontSize = args.fontSize;
			if (typeof args?.server === "boolean") settings.server = args.server;
			// The store treats an empty save as the tab strip's explicit reset; the stub did not,
			// which made switching back to Strip look like it did nothing.
			if (args && Object.keys(args).length === 0) delete settings.tabStrip;
			// The settings the page writes back to itself; without these the pane re-renders the old
			// value and a control looks dead even when the real store would keep it.
			for (const key of [
				"tabStrip",
				"fontFamily",
				"spellcheck",
				"reduceMotion",
				"toolShell",
				"timelineWidth",
				"density",
				"background",
				"locale",
				"defaultWorktree",
				"activeProvider",
			]) {
				if (args?.[key] !== undefined) settings[key] = args[key];
			}
			if (typeof args?.soundOnDone === "boolean") settings.soundOnDone = args.soundOnDone;
			if (typeof args?.soundOnFail === "boolean") settings.soundOnFail = args.soundOnFail;
			if (typeof args?.soundOnAsk === "boolean") settings.soundOnAsk = args.soundOnAsk;
			if (Array.isArray(args?.railTabs)) settings.railTabs = [...args.railTabs];
			if (args?.keybinds?.chords) settings.keybinds.chords = { ...args.keybinds.chords };
			if (text(args, "apiKey")) settings.keyStored = true;
			return { ...settings, keybinds: { ...settings.keybinds } };
		},
		"model.list": () => models.map((model) => ({ ...model })),
		"worktree.pick": () => ({ path: "~/dev/apps/perch-crust" }),
		diff: () => ({
			ok: true,
			files: [{ path: "public/ui/app.js", diff: DIFF }],
			truncated: false,
		}),
		compact: () => ({ ok: true, text: "Folded the six oldest exchanges into one summary." }),
		undo: () => ({ ok: true, restored: ["public/ui/app.js"], removed: 1, note: "Restored 1 file." }),
		jobs: (args) => {
			const op = text(args, "op") || "list";
			if (op === "kill") {
				jobs = jobs.map((job) => (job.id === text(args, "id") ? { ...job, running: false, exitCode: 0 } : job));
				return { ok: true, killedPid: 4821 };
			}
			if (op === "output") return { ok: true, output: "bun test v1.4.5\n218 pass, 0 fail" };
			return { ok: true, jobs: jobs.map((job) => ({ ...job })) };
		},
		schedule: (args) => {
			const op = text(args, "op") || "list";
			if (op === "cancel") {
				schedule = schedule.filter((entry) => entry.id !== text(args, "id"));
				return { ok: true };
			}
			if (op === "add" || op === "create" || op === "save") {
				const entry = {
					id: `sched-${schedule.length + 1}`,
					session: text(args, "session") || sessions[0].id,
					prompt: text(args, "prompt") || "Preview scheduled prompt",
					dueAt: now + HOUR,
				};
				schedule = [...schedule, entry];
				return { ok: true, id: entry.id };
			}
			return { ok: true, entries: schedule.map((entry) => ({ ...entry })) };
		},
		"unread.list": () => ({ ...unread }),
		"unread.seen": (args) => {
			const id = text(args, "id");
			unread[id] = 0;
			return replayCursor(id);
		},
	};

	const calls = [];
	const crust = {
		ready: Promise.resolve(),
		invoke(name, args = {}) {
			calls.push({ name, args });
			const handler = handlers[name];
			if (handler) return Promise.resolve().then(() => handler(args));
			// An unrecognised command still answers, so the page never shows a refusal note.
			return Promise.resolve(true);
		},
	};

	Object.defineProperty(window, "crust", { value: crust, configurable: true, writable: true });
	window.__preview = { calls, handlers: Object.keys(handlers), sessions, transcript };
})();
