// Poll loop: one request at a time. 120 ms while a turn runs, 1 s when idle,
// 2 s after a refusal. The cursor survives a reload in sessionStorage.

const RUNNING_MS = 120;
const IDLE_MS = 1000;
const ERROR_MS = 2000;
const cursorKey = (id) => `perch-crust:cursor:${id}`;

function readCursor(id) {
	try {
		const raw = globalThis.sessionStorage?.getItem(cursorKey(id));
		const value = Number(raw);
		return Number.isFinite(value) && value > 0 ? value : 0;
	} catch {
		return 0;
	}
}

function writeCursor(id, cursor) {
	try {
		globalThis.sessionStorage?.setItem(cursorKey(id), String(cursor));
	} catch {
		// A private WebView may refuse storage; the loop still works in memory.
	}
}

function clearCursor(id) {
	try {
		globalThis.sessionStorage?.removeItem(cursorKey(id));
	} catch {
		// Nothing to clear.
	}
}

export function mount(root, ctx) {
	let id = null;
	let cursor = 0;
	let timer = null;
	let inFlight = false;
	let stopped = true;
	let noteLatched = false;

	// Quiet invoke gives us the refusal sentence without the banner. Draw one
	// transcript note per failure run; the latch is the dedupe (no second set).
	// A success clears it in tick(), so a later failure can speak again.
	const onFailure = (sentence) => {
		if (noteLatched) return;
		noteLatched = true;
		const items = ctx.state?.get("items") ?? [];
		ctx.state?.set("items", [...items, { kind: "note", text: sentence }]);
	};

	const clear = () => {
		if (timer !== null) {
			clearTimeout(timer);
			timer = null;
		}
	};

	const schedule = (delay) => {
		clear();
		if (stopped || !id) return;
		timer = setTimeout(tick, delay);
	};

	function setCursor(value) {
		if (!Number.isFinite(value) || value <= cursor) return;
		cursor = value;
		writeCursor(id, cursor);
		ctx.state.set("cursor", cursor);
	}

	async function tick() {
		timer = null;
		if (stopped || !id || inFlight) return;
		inFlight = true;
		let failed = false;
		try {
			const answer = await ctx.invoke("poll", { id, cursor }, { quiet: true, onFailure });
			if (answer === undefined) {
				failed = true;
			} else {
				noteLatched = false; // a success lets a later failure speak again
				const events = Array.isArray(answer.events) ? answer.events : [];
				if (events.length) ctx.state.applyEvents(events);
				for (const event of events) if (Number.isFinite(event.seq)) setCursor(event.seq);
				setCursor(answer.cursor);
			}
		} catch {
			failed = true;
		} finally {
			inFlight = false;
		}
		if (failed) {
			root.setAttribute("data-poll", "refused");
			schedule(ERROR_MS);
			return;
		}
		root.setAttribute("data-poll", "ok");
		schedule(ctx.state.get("turn") === "running" ? RUNNING_MS : IDLE_MS);
	}

	return {
		cursorFor(sessionId) {
			return readCursor(sessionId);
		},
		start(sessionId, atCursor) {
			stopped = false;
			noteLatched = false;
			id = sessionId;
			cursor = Number.isFinite(atCursor) ? atCursor : readCursor(sessionId);
			ctx.state.set("cursor", cursor);
			schedule(0);
		},
		stop() {
			stopped = true;
			clear();
		},
		wake() {
			if (!stopped && id) schedule(0);
		},
		clear(sessionId) {
			clearCursor(sessionId);
		},
	};
}
