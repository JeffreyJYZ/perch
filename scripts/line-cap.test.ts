/**
 * House rule: every source file stays at or under 200 lines (`AGENTS.md`, "200 lines
 * per file"). This walks public/, src/ and scripts/ and fails, by name, on any .ts,
 * .js or .css over the cap. A file too large to split right now is recorded below
 * with a reason and the date it was accepted. The list may only shrink: the second
 * test fails when an allowlisted file is no longer over the cap, so a split forces
 * the entry's removal.
 */
import { expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const CAP = 200;
const root = join(import.meta.dir, "..");
const ROOTS = ["public", "src", "scripts"];
const EXT = /\.(?:ts|js|css)$/;
const SKIP_DIRS = new Set(["node_modules", "dist", ".crust", ".git", "target"]);
const SKIP_FILE = /\.(?:gen|generated|min)\.(?:ts|js|css)$/;

// Each entry is a file whose split is a genuinely separate job, named with why it
// stands today and the date it was accepted. Nothing is exempt by pattern; every
// exemption is one file, one reason.
const ALLOW = new Map<string, { reason: string; date: string }>([
	["public/ui/about-pane.test.js", { reason: "About rules test; splitting is a separate test refactor", date: "2026-12-10" }],
	["public/ui/app.js", { reason: "single entry point wiring every module; an architectural split", date: "2026-12-10" }],
	["public/ui/page-zoom.test.js", { reason: "page zoom test; splitting is a separate test refactor", date: "2026-12-10" }],
	["public/ui/project-picker.test.js", { reason: "project picker test; splitting is a separate test refactor", date: "2026-12-10" }],
	["public/ui/settings-index.test.js", { reason: "settings index test, many nav assertions; separate job", date: "2026-12-10" }],
	["public/ui/settings.js", { reason: "settings mount wiring across panes; an architectural split", date: "2026-12-10" }],
	["public/ui/settings.pane.test.js", { reason: "settings pane test; splitting is a separate test refactor", date: "2026-12-10" }],
	["scripts/geometry-audit/separators.ts", { reason: "one audit rule module; splitting touches the audit lane", date: "2026-12-10" }],
	["scripts/preview-stub.js", { reason: "single-file preview bridge that installs window.crust synchronously; splitting changes load order", date: "2026-12-10" }],
	["src/menu-tree.ts", { reason: "menu as one data tree; splitting is a separate job", date: "2026-12-10" }],
	["src/screens.test.ts", { reason: "capture seam test; splitting is a separate test refactor", date: "2026-12-10" }],
]);

const lines = (path: string) => {
	const text = readFileSync(path, "utf8");
	if (text === "") return 0;
	return text.split("\n").length - (text.endsWith("\n") ? 1 : 0);
};

type Hit = { file: string; lines: number };
function walk(rel: string, out: Hit[]) {
	for (const entry of readdirSync(join(root, rel), { withFileTypes: true })) {
		const childRel = `${rel}/${entry.name}`;
		if (entry.isDirectory()) {
			if (!SKIP_DIRS.has(entry.name)) walk(childRel, out);
		} else if (EXT.test(entry.name) && !SKIP_FILE.test(entry.name)) {
			const count = lines(join(root, childRel));
			if (count > CAP) out.push({ file: childRel, lines: count });
		}
	}
}

const over: Hit[] = [];
for (const rel of ROOTS) walk(rel, over);

test("no source file is over the 200-line cap outside the allowlist", () => {
	const offenders = over.filter((hit) => !ALLOW.has(hit.file));
	expect(offenders.map((hit) => `${hit.file} (${hit.lines})`)).toEqual([]);
});

test("every allowlist entry still exists and is still over the cap", () => {
	const stale = [...ALLOW.keys()].filter((file) => !over.some((hit) => hit.file === file));
	expect(stale).toEqual([]);
});
