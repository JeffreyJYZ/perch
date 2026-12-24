import { afterAll, expect, test } from "bun:test";
import { rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { startJob } from "./spawn.ts";
import { JobRegistry } from "./registry.ts";

const registry = new JobRegistry();

afterAll(() => rmSync(registry.tempDir(), { recursive: true, force: true }));

async function waitFor(done: () => boolean, label: string, ms = 3000): Promise<void> {
	const limit = Date.now() + ms;
	while (!done()) {
		if (Date.now() > limit) throw new Error(`timed out waiting for ${label}`);
		await Bun.sleep(20);
	}
}

test("a background job outlives its call, is listed, and is read from its file", async () => {
	const started = await startJob("printf hello; sleep 0.2; printf world", tmpdir(), registry);
	expect(started.ok).toBe(true);
	if (!started.ok) return;
	expect(started.pid).toBeGreaterThan(0);
	const view = registry.list().find((job) => job.id === started.jobId);
	expect(view).toMatchObject({ id: started.jobId, running: true });

	await waitFor(
		() => registry.get(started.jobId)?.running === false,
		"job finish",
	);
	const read = await registry.read(started.jobId, 8000);
	expect(read.ok).toBe(true);
	if (!read.ok) return;
	expect(read.output).toBe("helloworld");
	expect(read.exitCode).toBe(0);
});

test("a non-zero exit closes the record with a code, not a tool failure", async () => {
	const started = await startJob("exit 7", tmpdir(), registry);
	expect(started.ok).toBe(true);
	if (!started.ok) return;
	await waitFor(() => registry.get(started.jobId)?.running === false, "exit 7");
	expect(registry.get(started.jobId)).toMatchObject({ running: false, exitCode: 7 });
});

test("kill stops the whole group and closes the record", async () => {
	const started = await startJob("sleep 30", tmpdir(), registry);
	expect(started.ok).toBe(true);
	if (!started.ok) return;
	const killed = registry.kill(started.jobId);
	expect(killed).toEqual({ ok: true, killedPid: started.pid });
	await waitFor(() => registry.get(started.jobId)?.running === false, "kill");
	expect(registry.get(started.jobId)?.running).toBe(false);
});

test("a full registry refuses and the reason names the cap", async () => {
	const full = new JobRegistry();
	for (let i = 0; i < 16; i++) {
		full.add({
			id: `fake-${i}`,
			command: "true",
			cwd: tmpdir(),
			pid: 1_000_000 + i,
			outputPath: "/dev/null",
		});
	}
	const started = await startJob("echo never", tmpdir(), full);
	expect(started).toEqual({ ok: false, reason: "job cap of 16 reached; kill a job first" });
});
