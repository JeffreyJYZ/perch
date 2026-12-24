// Shared fake DOM, fake clock and bridge for the hover-peek suites. No network,
// no app: the clock is injected so the 500ms boundary is exact, not timed.

import { make } from "./test-dom.js";

export const flush = async () => {
	for (let i = 0; i < 4; i++) await Promise.resolve();
};

const answer = () => ({
	ok: true,
	title: "Peek title",
	worktree: "/tmp/x/myproj",
	updatedAt: Date.now() - 120_000,
	last: "The last answer text",
});

export function peekHarness(mountPeek, value = answer(), failure = null) {
	const previous = globalThis.document;
	const docListeners = {};
	const doc = {
		body: make("body"),
		createElement: (tag) => make(tag),
		addEventListener(type, fn) {
			(docListeners[type] ||= []).push(fn);
		},
		removeEventListener(type, fn) {
			docListeners[type] = (docListeners[type] || []).filter((f) => f !== fn);
		},
	};
	globalThis.document = doc;
	const list = make("ul");
	const row = make("li");
	row.className = "session-row";
	row.setAttribute("data-session-id", "s1");
	row.setAttribute("title", "myproj\nmodel");
	const select = make("button");
	select.className = "session-title";
	row.append(select);
	const other = make("li");
	other.className = "session-row";
	other.setAttribute("data-session-id", "s2");
	list.append(row, other);

	let time = 0;
	let seq = 0;
	const jobs = new Map();
	const schedule = (fn, ms) => {
		const id = ++seq;
		jobs.set(id, { at: time + ms, fn });
		return id;
	};
	const cancel = (id) => jobs.delete(id);
	const calls = [];
	const ctx = {
		invoke: async (name, args, options) => {
			calls.push([name, args, options]);
			if (failure) throw failure;
			return typeof value === "function" ? value(args) : value;
		},
	};
	const peek = mountPeek(list, ctx, { document: doc, schedule, cancel, delay: 500 });
	const h = {
		row,
		other,
		peek,
		pop: () => peek.popover,
		calls,
		advance(ms) {
			time += ms;
			for (const [id, job] of [...jobs]) {
				if (job.at <= time) {
					jobs.delete(id);
					job.fn();
				}
			}
		},
		emit(type, target, extra = {}) {
			for (const fn of list.listeners[type] || []) {
				fn({ target, preventDefault() {}, ...extra });
			}
		},
		docEmit(type, ev = {}) {
			for (const fn of docListeners[type] || []) fn({ preventDefault() {}, ...ev });
		},
		peekCalls: () => calls.filter(([name]) => name === "session.peek"),
		restore: () => {
			globalThis.document = previous;
		},
	};
	return h;
}
