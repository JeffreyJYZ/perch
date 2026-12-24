/** transcript-bottom: dev mapping, parked action, bundle refusal. */
import { expect, mock, test } from "bun:test";
import { BUNDLE_PATH, parkScreen, screenActions, seamActions } from "./screens.ts";

const WORKTREE = "/work/perch";

test("transcript-bottom maps to one scroll action", () => {
	expect(screenActions("transcript-bottom", WORKTREE)).toEqual([{ action: "transcript.bottom" }]);
});

test("the scroll action parks on the page mailbox only in dev", () => {
	const enqueue = mock((_action: string, _args?: Record<string, unknown>) => {});
	parkScreen("transcript-bottom", WORKTREE, enqueue);
	expect(enqueue.mock.calls).toEqual([["transcript.bottom", undefined]]);
});

test("a built bundle returns no transcript action at all", () => {
	expect(seamActions("transcript-bottom", WORKTREE, BUNDLE_PATH)).toEqual([]);
	expect(seamActions("transcript-bottom", WORKTREE, "built")).toEqual([]);
	expect(seamActions(undefined, WORKTREE)).toEqual([]);
});
