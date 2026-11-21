import { afterEach, beforeEach, expect, test } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { settingsView } from "../store/mcp-servers.ts";
import { resetDataDir, setDataDir } from "../store/paths.ts";
import { reloadCommand, type ReloadDeps } from "./reload.ts";
import type { ListedSkill } from "./skills.ts";

let dir: string;

beforeEach(() => {
	dir = mkdtempSync(join(tmpdir(), "perch-reload-"));
	setDataDir(dir);
});

afterEach(() => {
	resetDataDir();
	rmSync(dir, { recursive: true, force: true });
});

function harness(fail?: string) {
	let calls = 0;
	let seen: unknown[] = [];
	const mcp = {
		async reconcile(configs: unknown[]) {
			calls++;
			seen = configs;
			if (fail) throw new Error(fail);
		},
	};
	const skills: ListedSkill[] = [
		{ name: "alpha", description: "first", root: "/skills/alpha" },
		{ name: "beta", description: "second", root: "/skills/beta" },
	];
	const run = (deps: ReloadDeps = {}) =>
		reloadCommand({}, mcp as never, { listSkills: () => ({ ok: true, skills }), ...deps });
	return { run, calls: () => calls, seen: () => seen };
}

function writeSettings(value: Record<string, unknown>): void {
	writeFileSync(join(dir, "settings.json"), `${JSON.stringify(value)}\n`);
}

test("config.reload reconciles once and answers servers, skills and the settings view", async () => {
	writeSettings({
		theme: "light",
		model: "vendor/model",
		mcpServers: [
			{ name: "a", command: "alpha" },
			{ name: "b", url: "http://b.test/mcp" },
		],
	});
	const h = harness();
	const answer = await h.run();
	expect(h.calls()).toBe(1);
	expect((h.seen() as { name: string }[]).map((s) => s.name)).toEqual(["a", "b"]);
	expect(answer.ok).toBe(true);
	expect(answer.servers).toBe(2);
	expect(answer.skills.map((s) => s.name)).toEqual(["alpha", "beta"]);
	expect(answer.settings).toEqual(settingsView());
	expect(answer.settings.theme).toBe("light");
});

test("a settings file changed on disk is read on the next reload, no restart", async () => {
	writeSettings({ theme: "dark" });
	const first = await harness().run();
	expect(first.settings.theme).toBe("dark");

	writeSettings({ theme: "light" });
	const second = await harness().run();
	// This is the assertion that a theme changed on disk is applied without a restart.
	expect(second.settings.theme).toBe("light");
});

test("an empty settings file answers zero servers and an empty skill list", async () => {
	const h = harness();
	const answer = await h.run({ listSkills: () => ({ ok: true, skills: [] }) });
	expect(h.calls()).toBe(1);
	expect(answer.servers).toBe(0);
	expect(answer.skills).toEqual([]);
});

test("a skills discovery failure leaves skills empty but keeps the reload", async () => {
	writeSettings({ theme: "light" });
	const h = harness();
	const answer = await h.run({ listSkills: () => { throw new Error("no skills root"); } });
	expect(answer.ok).toBe(true);
	expect(answer.skills).toEqual([]);
	expect(answer.settings.theme).toBe("light");
});

test("a reconcile failure rejects with the backend sentence", async () => {
	writeSettings({ theme: "light" });
	const h = harness("settings.json is unreadable");
	await expect(h.run()).rejects.toThrow("settings.json is unreadable");
	expect(h.calls()).toBe(1);
});
