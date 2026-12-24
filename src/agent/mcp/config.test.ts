import { afterEach, beforeEach, expect, test } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { resetDataDir, setDataDir, settingsPath } from "../../store/paths.ts";
import { configKey, readMcpServers, transportOf } from "./config.ts";

let dir: string;
beforeEach(() => {
	dir = mkdtempSync(join(tmpdir(), "perch-mcp-config-"));
	setDataDir(dir);
});
afterEach(() => {
	resetDataDir();
	rmSync(dir, { recursive: true, force: true });
});

function write(value: unknown): void {
	writeFileSync(settingsPath(), JSON.stringify(value));
}

test("reads stdio and http entries from settings.json", () => {
	write({
		baseUrl: "https://example.test/v1",
		mcpServers: [
			{ name: "files", transport: "stdio", command: "mcp-files", args: ["--root", "."] },
			{ name: "linear", transport: "http", url: "https://mcp.example.test/mcp", enabled: false },
		],
	});
	const servers = readMcpServers();
	expect(servers.map((server) => server.name)).toEqual(["files", "linear"]);
	expect(transportOf(servers[0]!)).toBe("stdio");
	expect(transportOf(servers[1]!)).toBe("http");
	expect(servers[1]?.enabled).toBe(false);
});

test("infers a transport from the shape when the pane omits it", () => {
	write({ mcpServers: [{ name: "a", command: "a-cmd" }, { name: "b", url: "http://b.test" }] });
	expect(readMcpServers().map(transportOf)).toEqual(["stdio", "http"]);
});

test("a missing, malformed or wrongly shaped key yields no servers", () => {
	expect(readMcpServers()).toEqual([]);
	writeFileSync(settingsPath(), "{not json");
	expect(readMcpServers()).toEqual([]);
	write({ mcpServers: { name: "not-an-array" } });
	expect(readMcpServers()).toEqual([]);
});

test("entries without a name or any target are skipped", () => {
	write({ mcpServers: [{ command: "unnamed" }, { name: "empty" }, null, 7] });
	expect(readMcpServers()).toEqual([]);
});

test("a changed command or url changes the connection key", () => {
	const a = { name: "files", transport: "stdio" as const, command: "one" };
	expect(configKey(a)).toBe(configKey({ ...a }));
	expect(configKey(a)).not.toBe(configKey({ ...a, command: "two" }));
	expect(configKey(a)).not.toBe(configKey({ name: "files", transport: "http", url: "http://x" }));
});
