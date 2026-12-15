import { expect, test } from "bun:test";
import { mkdtempSync, copyFileSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { withHold } from "./cell-hold.ts";
import { auditLanded } from "./frame-copy.ts";
import { landRow, nativeRow, waitForSeamFrame } from "./cells-core.ts";
import { SURFACES } from "./surfaces.ts";
import { READY_MISSING } from "../../public/ui/capture-action.js";

// Real work in these tests runs longer than bun's 5s default under full-suite load.
const TEST_TIMEOUT_MS = 15_000;

const surface = (name: string, theme = "dark") =>
	SURFACES.find((s) => s.name === name && s.theme === theme)!;

test("a native panel and a native preview declare a row and write no file", () => {
	const panel = nativeRow(surface("preview"));
	const preview = nativeRow(surface("preview-panel"));
	expect(panel?.path).toBe("—");
	expect(panel?.dest).toBeUndefined();
	expect(panel?.evidence.startsWith("native-panel:")).toBe(true);
	expect(preview?.path).toBe("—");
	expect(preview?.dest).toBeUndefined();
	expect(preview?.evidence.startsWith("native-panel:")).toBe(true);
	expect(nativeRow(surface("home"))).toBeNull();
}, TEST_TIMEOUT_MS);

test("a landed frame that is corrupted after the copy fails the audit", async () => {
	const dir = mkdtempSync(join(tmpdir(), "perch-cell-"));
	try {
		const cache = join(dir, "cache.png");
		copyFileSync("docs/design/preview/home-dark-real.png", cache);
		const dest = join(dir, "dest.png");
		const landed = await landRow(surface("home"), cache, dest);
		expect(landed.failure).toBeUndefined();
		expect(readFileSync(dest).length).toBeGreaterThan(1024);
		writeFileSync(dest, readFileSync(dest).subarray(0, 400));
		const failures = await auditLanded([landed.row as never]);
		expect(failures.length).toBe(1);
		expect(failures[0]).toContain("changed after landing");
	} finally {
		rmSync(dir, { recursive: true, force: true });
	}
}, TEST_TIMEOUT_MS);

test("a failing capture still releases the held window", async () => {
	const calls: string[] = [];
	const app = {
		invoke: async (namespace: string, command: string) => {
			calls.push(`${namespace}.${command}`);
			return { ok: true };
		},
	};
	await expect(
		withHold(app, "main", async () => {
			throw new Error("boom");
		}),
	).rejects.toThrow("boom");
	expect(calls).toEqual(["testing.hold", "testing.release"]);
}, TEST_TIMEOUT_MS);

test("a late seam write lands once the file becomes non-empty", async () => {
	const dir = mkdtempSync(join(tmpdir(), "perch-seam-"));
	try {
		const cache = join(dir, "cache.png");
		const content = readFileSync("docs/design/preview/home-dark-real.png");
		writeFileSync(cache, Buffer.alloc(0));
		setTimeout(() => writeFileSync(cache, content), 300);
		const app = { console: async () => ({ entries: [] }) };
		const bytes = await waitForSeamFrame(cache, app, 5000);
		expect(bytes).toBeGreaterThan(1024);
	} finally {
		rmSync(dir, { recursive: true, force: true });
	}
}, TEST_TIMEOUT_MS);

test("a zero-byte seam file is never treated as a landed frame", async () => {
	const dir = mkdtempSync(join(tmpdir(), "perch-seam-"));
	try {
		const cache = join(dir, "cache.png");
		writeFileSync(cache, Buffer.alloc(0));
		const app = { console: async () => ({ entries: [] }) };
		await expect(waitForSeamFrame(cache, app, 1500)).rejects.toThrow("never landed");
	} finally {
		rmSync(dir, { recursive: true, force: true });
	}
}, TEST_TIMEOUT_MS);

test("a named ready failure stops the waiter at once and names the selector", async () => {
	const dir = mkdtempSync(join(tmpdir(), "perch-seam-"));
	try {
		const cache = join(dir, "cache.png");
		writeFileSync(cache, Buffer.alloc(0));
		const message = `${READY_MISSING} #model-list .pick-model`;
		const app = { console: async () => ({ entries: [{ args: [message] }] }) };
		const started = Date.now();
		await expect(waitForSeamFrame(cache, app, 30000)).rejects.toThrow(message);
		expect(Date.now() - started).toBeLessThan(2000); // fail now, never wait out 30s
		expect(readFileSync(cache).length).toBe(0); // no frame was silently accepted
	} finally {
		rmSync(dir, { recursive: true, force: true });
	}
}, TEST_TIMEOUT_MS);

test("--only naming no surface exits non-zero", () => {
	const proc = Bun.spawnSync(["bun", "scripts/capture-surfaces/cells.ts", "--only", "nope"], {
		cwd: new URL("../..", import.meta.url).pathname,
	});
	expect(proc.exitCode).toBe(1);
	expect(proc.stderr.toString()).toContain("unknown surface");
}, TEST_TIMEOUT_MS);
