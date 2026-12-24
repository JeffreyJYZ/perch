import { expect, test } from "bun:test";
import { existsSync, mkdirSync, utimesSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import {
	GEOMETRY_CACHE_ROOT,
	pruneCrustTest,
	pruneGeometryCache,
	removeRunDir,
} from "./home-cache.ts";

function tdir(name: string): string {
	const d = join(tmpdir(), `perch-home-${name}-${Date.now()}-${Math.random()}`);
	mkdirSync(d, { recursive: true });
	return d;
}

test("removeRunDir deletes a created directory", () => {
	const d = tdir("run");
	writeFileSync(join(d, "x"), "y");
	removeRunDir(d);
	expect(existsSync(d)).toBe(false);
});

test("pruneGeometryCache removes old dead, keeps recent and alive", () => {
	const root = tdir("geom");
	const now = 10_000;
	const oldDead = `${now - 5000}-999999`;
	const recentDead = `${now - 100}-999998`;
	const alivePid = process.pid;
	const aliveDir = `${now - 5000}-${alivePid}`;
	for (const n of [oldDead, recentDead, aliveDir]) mkdirSync(join(root, n));
	const res = pruneGeometryCache(root, {
		now,
		maxAgeMs: 1000,
		isAlive: (pid) => pid === alivePid,
		allowedRoot: root,
	});
	expect(res.removed).toContain(oldDead);
	expect(res.removed).not.toContain(recentDead);
	expect(res.removed).not.toContain(aliveDir);
	expect(existsSync(join(root, oldDead))).toBe(false);
	expect(existsSync(join(root, recentDead))).toBe(true);
	expect(existsSync(join(root, aliveDir))).toBe(true);
});

test("pruneGeometryCache refuses a path outside the cache root", () => {
	expect(() => pruneGeometryCache("/etc", { allowedRoot: GEOMETRY_CACHE_ROOT })).toThrow();
});

test("pruneCrustTest keeps recent and alive, removes the rest", () => {
	const root = tdir("crust");
	const names = ["a", "b", "c", "d", "e"];
	for (let i = 0; i < names.length; i++) {
		const d = join(root, names[i]);
		mkdirSync(d);
		writeFileSync(join(d, "f"), names[i]);
		utimesSync(d, new Date(1000 + i), new Date(1000 + i));
	}
	const alivePid = process.pid;
	const aliveDir = join(root, `old-${alivePid}`);
	mkdirSync(aliveDir);
	writeFileSync(join(aliveDir, "f"), "x");
	utimesSync(aliveDir, new Date(0), new Date(0));
	const res = pruneCrustTest(root, {
		keep: 2,
		isAlive: (pid) => pid === alivePid,
		allowedRoot: root,
	});
	expect(res.removed).toContain("a");
	expect(res.removed).toContain("b");
	expect(existsSync(aliveDir)).toBe(true);
});

test("pruneCrustTest refuses a path outside the cache root", () => {
	expect(() => pruneCrustTest("/etc", { allowedRoot: join(process.cwd(), ".crust") })).toThrow();
});