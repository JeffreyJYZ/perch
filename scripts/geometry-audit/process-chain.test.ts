/** Chain accounting is marker-scoped and never touches the human's app. */
import { expect, test } from "bun:test";
import { ALLOWED_PATHS, chainCounts, formatChain, parseChain } from "./process-chain.ts";

const markers = {
	cache: "/Users/jyz/Library/Caches/perch-geometry/run-1",
	worktree: "/Users/jyz/dev/worktrees/perch-crust/geometry-1",
};

const listing = [
	` 100 1 100 01:00 bun ${markers.cache}/launcher.ts 1 2 3`,
	` 101 100 101 00:59 bun ${markers.worktree}/node_modules/.bin/crust dev --config crust.probe.config.ts`,
	` 102 101 101 00:58 bun /Users/jyz/dev/apps/perch-crust/node_modules/crust/src/runtime.ts --config ${markers.worktree}/crust.probe.config.ts`,
	` 103 102 101 00:57 bun /Users/jyz/dev/apps/perch-crust/node_modules/crust/src/runtime-crash-guard.ts --guard --pid 102 --root ${markers.cache}/home/dark`,
	` 900 1 900 99:00 bun /Applications/perch-crust-stable.app/Contents/MacOS/crust-app`,
	` 901 1 901 99:00 bun /Users/jyz/dev/apps/perch-crust/dist/perch-crust.app/Contents/MacOS/crust-app`,
	` 902 1 902 00:30 bun /Users/jyz/dev/worktrees/perch-crust/other/node_modules/crust/src/runtime.ts`,
].join("\n");

test("all four chain links are counted, the human app and siblings are not", () => {
	const rows = parseChain(listing, markers, 0);
	expect(rows.map((row) => row.pid)).toEqual([100, 101, 102, 103]);
	expect(chainCounts(rows)).toEqual({ launchers: 1, runtimes: 2, other: 1 });
	expect(rows.map((row) => row.pgid)).toEqual([100, 101, 101, 101]);
	expect(formatChain(rows.slice(0, 1))).toContain("pid 100 age 01:00 parent 1 group 100");
});

test("allowlist paths are explicit and distinguishable", () => {
	expect(ALLOWED_PATHS.length).toBe(2);
	expect(parseChain(listing, markers, 100).some((row) => row.pid === 100)).toBe(false);
});
