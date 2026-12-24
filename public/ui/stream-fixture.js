// The measured turn, byte for byte from
// ~/Library/Application Support/app.crust.perch-crust/sessions/20261121-185102-1.jsonl:
// two reasoning deltas, one answer delta, then the persisted pair. Shared by the state fold
// test and the rendered transcript test, so both replay the same journal.
export const REASONING =
	'The user wants a short sentence reply: "hello from perch." Just respond. No tools needed.';
export const ANSWER = "Hello from perch.";

export const JOURNAL = [
	{ seq: 1, type: "status", turn: "running" },
	{
		seq: 2,
		type: "item",
		item: { kind: "user", text: "Reply with one short sentence: hello from perch." },
	},
	{ seq: 3, type: "delta", id: "round-1-r", text: "The" },
	{ seq: 4, type: "delta", id: "round-1-r", text: REASONING.slice(3) },
	{ seq: 5, type: "delta", id: "round-1", text: ANSWER },
	{ seq: 6, type: "item", item: { kind: "reasoning", text: REASONING } },
	{ seq: 7, type: "item", item: { kind: "assistant", text: ANSWER } },
	{ seq: 8, type: "status", turn: "idle" },
];
