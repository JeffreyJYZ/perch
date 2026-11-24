// The one session opener, and the sequence that decides which opener wins. A boot restore
// is a request, not a verdict: an explicit switch (New session, a rail row, a tab, history
// travel) claims the sequence, so a restore that resolves afterwards leaves activeId where
// the person put it. Commands wait for the restore and for any switch already running, so a
// prompt is sent to the session whose id the header shows, never the one the restore reopened.
// A wait is bounded: a bridge call that never answers releases the queue and says so once,
// instead of freezing the composer until the next boot. The attempt is not retired — a slow
// answer may still apply while nothing newer has claimed the sequence.

export const HOLD_TIMEOUT_MS = 10_000;
export const HOLD_TIMEOUT_LINE = `Session wait timed out after ${
	HOLD_TIMEOUT_MS / 1000
}s — queued actions released.`;

const SWITCHES = new Set(["session.new", "session.select", "session.import"]);

const later = (fn, ms) => globalThis.setTimeout(fn, ms);
const cancelLater = (handle) => globalThis.clearTimeout(handle);

export function createSessionBoot({
	ctx,
	controls,
	history,
	invoke,
	schedule = later,
	cancel = cancelLater,
}) {
	// Every open takes a stamp; only the newest stamp may write state. A restore takes one
	// too, so a claim started after it makes the late answer stale instead of authoritative.
	let stamp = 0;
	let claimed = 0;
	let restoring = 0;
	let pending = null;
	let releasePending = null;
	// Meta learned from session.new/session.open since this boot, so a list read that flew
	// before the click cannot erase the session the person is looking at.
	const known = new Map();

	/** Hold commands until the returned release runs, or the named deadline expires. */
	function hold() {
		let resolve;
		const promise = new Promise((done) => {
			resolve = done;
		});
		let handle = null;
		const release = () => {
			if (handle !== null) cancel(handle);
			handle = null;
			if (pending === promise) pending = null;
			if (releasePending === release) releasePending = null;
			resolve();
		};
		pending = promise;
		releasePending = release;
		handle = schedule(() => {
			if (pending !== promise) return; // superseded: a newer hold owns the queue
			release();
			// Not retired: the attempt's token still matches, so a slow answer may apply
			// later unless a newer explicit switch claims the sequence first.
			ctx.state?.patch({ error: HOLD_TIMEOUT_LINE });
		}, HOLD_TIMEOUT_MS);
		return release;
	}

	function reset() {
		stamp = 0;
		claimed = 0;
		restoring = 0;
		known.clear();
		releasePending?.();
	}

	function claim() {
		claimed = ++stamp;
		releasePending?.(); // a person's switch never waits behind a boot read
		return claimed;
	}

	/** Insert or replace one real meta, so the header and rail can name it at once. */
	function remember(meta) {
		if (!meta?.id) return;
		known.set(meta.id, meta);
		const list = ctx.state.get("sessions") ?? [];
		const at = list.findIndex((session) => session.id === meta.id);
		if (at < 0) return void ctx.state.set("sessions", [meta, ...list]);
		const next = list.slice();
		next[at] = { ...next[at], ...meta };
		ctx.state.set("sessions", next);
	}

	/** The boot list was read before any click; keep what was learned while it flew. */
	function seed(sessions) {
		if (!Array.isArray(sessions)) return;
		const ids = new Set(sessions.map((session) => session.id));
		const fresh = [...known.values()].filter((meta) => !ids.has(meta.id));
		ctx.state.set("sessions", [...fresh, ...sessions]);
	}

	async function refreshSessions(options = {}) {
		const sessions = await invoke("session.list", {}, options);
		if (Array.isArray(sessions)) ctx.state.set("sessions", sessions);
	}

	async function openSession(id, options = {}) {
		if (options.restore && claimed) return; // the restore lost before it wrote anything
		const token = options.restore ? restoring : claim();
		if (!token) return;
		const release = options.restore ? null : hold();
		// A restore's own reads are background: one status line, never a transcript note.
		const wire = options.restore ? { background: true } : {};
		try {
			const opened = await invoke("session.open", { id }, wire);
			if (!opened || token !== stamp) return;
			const tail = await invoke("poll", { id, cursor: Number.MAX_SAFE_INTEGER }, wire);
			if (token !== stamp) return;
			// The open answer carries the stored meta; insert it before activeId so the
			// header and the rail can name the session on the same render.
			remember(opened.meta);
			if (options.record !== false) history.record(id);
			controls.notify?.disarm?.();
			controls.tabs?.add(id);
			// session.open already drew the replayed items. Ask for the log's tail so the
			// poll loop does not draw that history a second time; the stored cursor is a floor.
			const at = Math.max(controls.poll.cursorFor(id), tail?.cursor ?? 0);
			ctx.state.reset(opened.items ?? [], at);
			// The stored usage comes from the same log read as the items. Live usage from a
			// running turn (already in state) wins until the turn ends and writes a new report.
			if (ctx.state.get("turn") !== "running" && opened.usage) {
				ctx.state.set("usage", opened.usage);
			}
			ctx.state.set("queue", opened.queue ?? []);
			ctx.state.set("activeId", id);
			controls.poll.start(id, at);
		} finally {
			release?.();
		}
	}

	/** Run the boot restore under its own stamp; false when an explicit switch already won. */
	async function restore(run) {
		if (claimed) return false;
		restoring = ++stamp;
		const release = hold();
		try {
			await run((id, options = {}) => openSession(id, { ...options, restore: true }));
			return true;
		} finally {
			release();
		}
	}

	/** Wait out every hold a restore or a switch set; a newer hold is followed, not skipped. */
	async function waitForHolds() {
		let seen = null;
		while (pending && pending !== seen) {
			seen = pending;
			await pending;
		}
	}

	/** A switch claims at once and holds the queue until it opens; everything else waits. */
	function gate(router) {
		return async (name, payload = {}) => {
			if (SWITCHES.has(name)) {
				claim();
				const release = hold();
				try {
					return await router(name, payload);
				} finally {
					release();
				}
			}
			await waitForHolds();
			const answer = await router(name, payload);
			// The first prompt retitles the session on the backend; one list read keeps the
			// header and rail in step without a restart.
			const retitled = name === "prompt.send" && answer !== undefined;
			if (retitled) void refreshSessions({ background: true });
			return answer;
		};
	}

	return { reset, claim, remember, seed, openSession, refreshSessions, restore, gate };
}
