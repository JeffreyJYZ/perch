/** Preview bridge, part 2 of 4: the settings / model / job / schedule fixtures and the arg text reader. */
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
