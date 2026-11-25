/** Flag parsing and report routing are hermetic: injected lock, no window, no real wait. */
import { expect, test } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { SURFACES } from "../capture-surfaces/surfaces.ts";
import { VALID_SURFACES, parseOptions } from "./options.ts";

const ROOT = resolve(import.meta.dir, "..", "..");
const BASELINE = join(ROOT, "docs", "design", "geometry-report.md");
const SCRIPT = join(ROOT, "scripts", "geometry-audit.ts");
const argv = (...args: string[]) => ["bun", SCRIPT, ...args];

function scratchEnv(dir: string, extra: Record<string, string> = {}) {
	return {
		...process.env,
		PERCH_AUDIT_COMMIT: "test",
		PERCH_AUDIT_LOCK: join(dir, ".lock"),
		...extra,
	};
}

async function spawnAudit(args: string[], env: Record<string, string>) {
	const proc = Bun.spawn(argv(...args), { cwd: ROOT, env, stdout: "pipe", stderr: "pipe" });
	const [out, err, code] = await Promise.all([
		new Response(proc.stdout).text(),
		new Response(proc.stderr).text(),
		proc.exited,
	]);
	return { text: `${out}${err}`, code };
}

test("default selects every surface and the committed baseline", () => {
	const options = parseOptions(argv(), BASELINE, ROOT);
	expect(options.surfaces.length).toBe(SURFACES.length);
	expect(options.reportPath).toBe(BASELINE);
	expect(options.flags).toBe("none (full baseline)");
});

test("repeatable and comma-separated --only selects exactly the named surfaces", () => {
	const once = parseOptions(argv("--only", "home"), BASELINE, ROOT);
	expect(once.surfaces.map((surface) => surface.name)).toEqual(["home", "home"]);
	expect(once.surfaces.map((surface) => surface.theme)).toEqual(["dark", "light"]);
	const many = parseOptions(argv("--only", "home,settings", "--only", "palette", "--themes", "dark"), BASELINE, ROOT);
	expect(many.surfaces.map((surface) => `${surface.name}/${surface.theme}`)).toEqual([
		"home/dark", "settings/dark", "palette/dark",
	]);
	expect(many.flags).toBe("--only home,settings,palette --themes dark");
});

test("unknown surface exits non-zero listing the valid names", async () => {
	expect(() => parseOptions(argv("--only", "nope"), BASELINE, ROOT)).toThrow(
		`valid surfaces: ${VALID_SURFACES.join(", ")}`,
	);
	const { text, code } = await spawnAudit(["--only", "nope"], scratchEnv(tmpdir()));
	expect(code).not.toBe(0);
	expect(text).toContain(`valid surfaces: ${VALID_SURFACES.join(", ")}`);
});

test("a partial run writes only to --report and leaves the baseline untouched", async () => {
	const dir = mkdtempSync(join(tmpdir(), "geometry-options-"));
	const custom = join(dir, "scratch.md");
	const before = readFileSync(BASELINE);
	try {
		const { text, code } = await spawnAudit(
			["--only", "home", "--themes", "dark", "--report", custom],
			scratchEnv(dir, { PERCH_AUDIT_DRY: "1" }),
		);
		expect(code).toBe(0);
		expect(text).toContain(`report ${custom}`);
		expect(readFileSync(custom, "utf8")).toContain("Flags: --only home --themes dark");
		expect(readFileSync(custom, "utf8")).toContain("## home (dark)");
		expect(readFileSync(BASELINE)).toEqual(before);
	} finally {
		rmSync(dir, { recursive: true, force: true });
	}
});

test("a second run waits on the injected lock and fails after the short timeout", async () => {
	const dir = mkdtempSync(join(tmpdir(), "geometry-lock-test-"));
	const lock = join(dir, ".lock");
	// A live owner (this test process) makes CaptureLock wait rather than take over.
	writeFileSync(lock, `pid=${process.pid}\nlabel=first-run\nsince=2026-11-25T00:00:00.000Z\n`);
	try {
		const { text, code } = await spawnAudit(
			["--only", "home", "--themes", "dark", "--report", join(dir, "scratch.md")],
			scratchEnv(dir, {
				PERCH_AUDIT_DRY: "1",
				PERCH_AUDIT_LOCK_TIMEOUT_MS: "150",
				PERCH_AUDIT_LOCK_POLL_MS: "20",
			}),
		);
		expect(code).toBe(1);
		expect(text).toContain("audit waiting for capture lock");
		expect(text).toContain("capture still locked");
		expect(existsFile(join(dir, "scratch.md"))).toBe(false);
	} finally {
		rmSync(dir, { recursive: true, force: true });
	}
});

function existsFile(path: string): boolean {
	try {
		readFileSync(path);
		return true;
	} catch {
		return false;
	}
}
