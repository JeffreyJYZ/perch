/** The capture matrix selects rows from argv before it touches a worktree, lock or frame. */
import { expect, test } from "bun:test";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { parseCaptureOptions, VALID_SURFACES } from "./options.ts";

const ROOT = resolve(import.meta.dir, "..", "..");
const SCRIPT = join(ROOT, "scripts", "capture-surfaces.ts");
const argv = (...args: string[]) => ["bun", SCRIPT, ...args];

async function spawnCapture(args: string[]) {
	const proc = Bun.spawn(argv(...args), {
		cwd: ROOT,
		stdout: "pipe",
		stderr: "pipe",
		env: { ...process.env },
	});
	const [out, err, code] = await Promise.all([
		new Response(proc.stdout).text(),
		new Response(proc.stderr).text(),
		proc.exited,
	]);
	return { text: `${out}${err}`, code };
}

test("--only about --themes dark selects exactly one row and routes the report", () => {
	const report = join(tmpdir(), "probe-about.md");
	const options = parseCaptureOptions(
		argv("--only", "about", "--themes", "dark", "--report", report),
	);
	expect(options.surfaces.map((surface) => `${surface.name}/${surface.theme}`)).toEqual([
		"about/dark",
	]);
	expect(options.reportPath).toBe(report);
	expect(options.reportOnly).toBe(true);
	expect(options.flags).toBe(`--only about --themes dark --report ${report}`);
});

test("single and comma-list names both select exactly those themes", () => {
	const once = parseCaptureOptions(argv("--only", "about"));
	expect(once.surfaces.map((surface) => `${surface.name}/${surface.theme}`)).toEqual([
		"about/dark",
		"about/light",
	]);
	const many = parseCaptureOptions(argv("--only", "about,tabs", "--themes", "dark"));
	expect(many.surfaces.map((surface) => `${surface.name}/${surface.theme}`)).toEqual([
		"about/dark",
		"tabs/dark",
	]);
	expect(many.reportOnly).toBe(false);
});

test("unknown names exit non-zero naming every valid surface, with no report written", async () => {
	const dir = mkdtempSync(join(tmpdir(), "capture-options-"));
	const report = join(dir, "probe.md");
	try {
		expect(() => parseCaptureOptions(argv("--only", "nope"))).toThrow(
			`valid surfaces: ${VALID_SURFACES.join(", ")}`,
		);
		const { text, code } = await spawnCapture([
			"--only",
			"nope",
			"--themes",
			"dark",
			"--report",
			report,
		]);
		expect(code).not.toBe(0);
		expect(text).toContain(`valid surfaces: ${VALID_SURFACES.join(", ")}`);
		expect(existsSync(report)).toBe(false);
	} finally {
		rmSync(dir, { recursive: true, force: true });
	}
});
