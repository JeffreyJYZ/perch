import { expect, test } from "bun:test";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { JOB_CAP, JobRegistry, type SpawnInit } from "./registry.ts";

function init(id: string): SpawnInit {
	return { id, command: `echo ${id}`, cwd: tmpdir(), pid: 1000 + id.length, outputPath: join(tmpdir(), `${id}.log`) };
}

test("a finished job stays listed with its exit code, not a dropped record", () => {
	const registry = new JobRegistry();
	expect(registry.add(init("a"))).toEqual({ ok: true });
	registry.finish("a", 7, null);
	const view = registry.list()[0];
	expect(view).toMatchObject({ id: "a", running: false, exitCode: 7 });
	expect(Object.keys(view).sort()).toEqual(["command", "exitCode", "id", "running", "startedAt"]);
});

test("a non-zero exit is data, never a failed read", async () => {
	const registry = new JobRegistry();
	const path = join(registry.tempDir(), "exit7.log");
	await Bun.write(path, "line one\nline two\n");
	expect(registry.add({ ...init("b"), outputPath: path })).toEqual({ ok: true });
	registry.finish("b", 7, null);
	const read = await registry.read("b", 8000);
	expect(read.ok).toBe(true);
	if (!read.ok) return;
	expect(read.exitCode).toBe(7);
	expect(read.running).toBe(false);
	expect(read.output).toBe("line one\nline two\n");
	expect(read.truncated).toBeUndefined();
});

test("read takes a bounded prefix, not the whole file into memory", async () => {
	const registry = new JobRegistry();
	const path = join(registry.tempDir(), "chatty.log");
	await Bun.write(path, "x".repeat(500));
	registry.add({ ...init("c"), outputPath: path });
	const read = await registry.read("c", 100);
	expect(read.ok).toBe(true);
	if (!read.ok) return;
	expect(read.output.length).toBe(100);
	expect(read.truncated).toEqual({ kept: 100, removed: 400, unit: "bytes" });
});

test("kill refuses an unknown id and an already-finished job", () => {
	const registry = new JobRegistry();
	expect(registry.kill("missing")).toEqual({ ok: false, reason: 'no job "missing"' });
	registry.add(init("d"));
	registry.finish("d", 0, null);
	expect(registry.kill("d")).toEqual({ ok: false, reason: 'job "d" is not running' });
});

test("the registry caps records at 16 with a named reason", () => {
	const registry = new JobRegistry();
	for (let i = 0; i < JOB_CAP; i++) expect(registry.add(init(`j${i}`))).toEqual({ ok: true });
	expect(registry.add(init("over"))).toEqual({
		ok: false,
		reason: "job cap of 16 reached; kill a job first",
	});
	// Finished stays on the list, so it does not free a slot; only removal does.
	registry.finish("j0", 0, null);
	expect(registry.add(init("still-over"))).toEqual({
		ok: false,
		reason: "job cap of 16 reached; kill a job first",
	});
	registry.clear();
	expect(registry.add(init("again"))).toEqual({ ok: true });
});

test("subscribers see add and finish, and can unsubscribe", () => {
	const registry = new JobRegistry();
	let changes = 0;
	const off = registry.subscribe(() => changes++);
	registry.add(init("e"));
	registry.finish("e", 0, null);
	registry.finish("e", 0, null); // no second notification
	off();
	registry.clear();
	expect(changes).toBe(2);
});
