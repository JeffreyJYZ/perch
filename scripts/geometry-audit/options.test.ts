/** Flag parsing is pure; one real single-surface run proves the scratch-report isolation. */
import { expect, test } from "bun:test";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { VALID_SURFACES, parseOptions } from "./options.ts";

const ROOT = resolve(import.meta.dir, "..", "..");
const BASELINE = join(ROOT, "docs", "design", "geometry-report.md");
const SCRIPT = join(ROOT, "scripts", "geometry-audit.ts");
const argv = (...args: string[]) => ["bun", SCRIPT, ...args];

test("default selects every surface and the committed baseline", () => {
	const options = parseOptions(argv(), BASELINE, ROOT);
	expect(options.surfaces.length).toBe(20);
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
	const proc = Bun.spawn(argv("--only", "nope"), { cwd: ROOT, stdout: "pipe", stderr: "pipe" });
	const [out, err, code] = await Promise.all([
		new Response(proc.stdout).text(),
		new Response(proc.stderr).text(),
		proc.exited,
	]);
	expect(code).not.toBe(0);
	expect(`${out}${err}`).toContain(`valid surfaces: ${VALID_SURFACES.join(", ")}`);
});

test("a partial run writes only to --report and leaves the baseline untouched", async () => {
	const scratch = mkdtempSync(join(tmpdir(), "geometry-options-"));
	const custom = join(scratch, "scratch.md");
	const before = readFileSync(BASELINE);
	try {
		const proc = Bun.spawn(argv("--only", "home", "--themes", "dark", "--report", custom), {
			cwd: ROOT,
			stdout: "pipe",
			stderr: "pipe",
		});
		const [out, err] = await Promise.all([new Response(proc.stdout).text(), new Response(proc.stderr).text()]);
		await proc.exited;
		expect(`${out}${err}`).toContain(`report ${custom}`);
		expect(readFileSync(custom, "utf8")).toContain("Flags: --only home --themes dark");
		expect(readFileSync(custom, "utf8")).toContain("## home (dark)");
		expect(readFileSync(BASELINE)).toEqual(before);
	} finally {
		rmSync(scratch, { recursive: true, force: true });
	}
}, 120_000);
