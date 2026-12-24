/** Preview bridge, part 3 of 4: command handlers for sessions, files, prompts and polling. */
const handlersA = {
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
};
