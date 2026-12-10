/** Preview bridge, part 4 of 4: the remaining handlers, the merged table, and the window install. */
const handlersB = {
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
// A and B were one object literal before the split; same entries, same order.
const handlers = { ...handlersA, ...handlersB };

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
