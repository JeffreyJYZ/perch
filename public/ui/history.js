// The window's session history: one recorder, one cursor, memory only.
// Every open path (rail, tab, home, palette, deep link) reaches openSession in
// app.js and calls record() there; back and forward open with record:false so
// travelling never adds an entry. Nothing here touches storage or the backend.

export const HISTORY_LIMIT = 20;

export function createHistory(limit = HISTORY_LIMIT) {
	let entries = [];
	let at = -1;

	return {
		record(id) {
			if (!id || entries[at] === id) return; // repeated opens of one session do not stack
			entries = entries.slice(0, at + 1); // a new open drops every forward entry
			entries.push(id);
			if (entries.length > limit) entries.shift();
			at = entries.length - 1;
		},
		back() {
			if (at <= 0) return null;
			at -= 1;
			return entries[at];
		},
		forward() {
			if (at < 0 || at >= entries.length - 1) return null;
			at += 1;
			return entries[at];
		},
		clear() {
			entries = [];
			at = -1;
		},
		get entries() {
			return [...entries];
		},
		get index() {
			return at;
		},
	};
}
