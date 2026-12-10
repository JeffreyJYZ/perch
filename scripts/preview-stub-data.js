/**
 * Preview bridge, part 1 of 4: fixture data and the in-memory transcript state.
 *
 * The preview servers concatenate `preview-stub-data.js`, `preview-stub-fixtures.js`,
 * `preview-stub-handlers.js` and `preview-stub-install.js` into ONE classic script served at
 * `/preview-stub.js`, wrapped in a single IIFE. That keeps every consumer's single `<script>` tag,
 * the synchronous install, and the load order (before the deferred module scripts) exactly as they
 * were. These parts share one scope; none is run on its own.
 *
 * The fixtures mirror src/protocol.ts: SessionMeta, Item, Settings, ModelInfo, Poll, jobs and
 * schedule entries. session.list / session.open / poll share one in-memory transcript per session,
 * so opening a session and polling it never disagree about items or cursors.
 */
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
