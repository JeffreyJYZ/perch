import { afterEach, beforeEach, expect, test } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { resetDataDir, setDataDir } from "../store/paths.ts";
import { extraCommands } from "./extra.ts";

let dir: string;

beforeEach(() => {
	dir = mkdtempSync(join(tmpdir(), "perch-wave34-"));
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
	const loop = { running: () => false, queueItems: () => [] };
	const handlers = extraCommands(
		loop as never,
		() => ({ baseUrl: "", apiKey: "", model: "" }),
		mcp as never,
	);
	return { handlers, count: () => calls, seen: () => seen };
}

function writeServers(servers: unknown[]): void {
	writeFileSync(join(dir, "settings.json"), `${JSON.stringify({ mcpServers: servers })}\n`);
}

test("config.reload calls reconcile exactly once and returns the counts and settings view", async () => {
	writeServers([{ name: "a", command: "alpha" }, { name: "b", url: "http://b.test/mcp" }]);
	const { handlers, count, seen } = harness();
	const answer = (await handlers["config.reload"]({})) as {
		ok: boolean;
		servers: number;
		skills: unknown[];
		settings: Record<string, unknown>;
	};
	expect(count()).toBe(1);
	expect(answer.ok).toBe(true);
	expect(answer.servers).toBe(2);
	expect(Array.isArray(answer.skills)).toBe(true);
	expect(typeof answer.settings).toBe("object");
	expect(answer.settings.mcpServers).toHaveLength(2);
	expect((seen() as { name: string }[]).map((s) => s.name)).toEqual(["a", "b"]);
});

test("config.reload re-reads the file, so an empty file answers zero servers", async () => {
	const { handlers, count } = harness();
	const answer = (await handlers["config.reload"]({})) as { ok: boolean; servers: number };
	expect(count()).toBe(1);
	expect(answer.ok).toBe(true);
	expect(answer.servers).toBe(0);
});

test("a reload failure keeps the backend's sentence", async () => {
	const { handlers } = harness("settings.json is unreadable");
	await expect(handlers["config.reload"]({})).rejects.toThrow("settings.json is unreadable");
});

test("about.get takes identity from app.info and the model from one settings read", () => {
	writeFileSync(join(dir, "settings.json"), `${JSON.stringify({ model: "vendor/model" })}\n`);
	const { handlers } = harness();
	const info = handlers["about.get"]({}) as Record<string, unknown>;
	expect(info.model).toBe("vendor/model");
	expect(info.dataDir).toBe(dir);
	expect(info.logPath).toBe(join(dir, "logs", "app.jsonl"));
	expect(String(info.crustVersion)).toMatch(/^\d+\.\d+/);
	for (const key of ["name", "version", "id"]) expect(typeof info[key]).toBe("string");
});
