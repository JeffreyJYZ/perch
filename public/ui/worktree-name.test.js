// Project labels are human names, never harness paths or run ids.
import { expect, test } from "bun:test";
import { projectName, worktreeName } from "./home-groups.js";
import { projectLabel } from "./header-facts.js";
import { sessionSub } from "./session-sub.js";

const RUN = "/Users/jyz/dev/worktrees/perch-crust/capture-1795601815639-80086";
const BAD = /capture-\d+-\d+|worktrees\/perch-crust\/capture-/;

test("worktreeName strips a capture folder and a worktrees/<repo>/<name> path", () => {
	expect(worktreeName(RUN)).toBe("perch-crust");
	expect(worktreeName("~/dev/worktrees/perch-crust/review")).toBe("perch-crust");
	expect(worktreeName("/work/perch-crust")).toBe("perch-crust");
	expect(worktreeName("")).toBe("Other");
});

test("no displayed project label matches a capture run id or worktree path", () => {
	const labels = [
		worktreeName(RUN),
		projectName(RUN),
		projectLabel({ worktree: RUN }),
		sessionSub({ worktree: RUN, updatedAt: 1795601815639 }, 1795601815639),
	];
	for (const label of labels) expect(label).not.toMatch(BAD);
});

test("the two rendered labels in the frame are the repository name", () => {
	expect(sessionSub({ worktree: RUN, updatedAt: 1795601815639 }, 1795601815639)).toBe(
		"perch-crust · just now",
	);
	expect(projectLabel({ worktree: RUN })).toBe("perch-crust");
});
