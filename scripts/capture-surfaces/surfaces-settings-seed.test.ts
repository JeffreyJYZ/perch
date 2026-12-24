/** The two formerly empty list frames now declare a seed, and no other frame moves. */
import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { SURFACES } from "./surfaces.ts";

test("provider and mcp-servers declare the settings fixture in both themes", () => {
	for (const name of ["provider", "mcp-servers"]) {
		const rows = SURFACES.filter((surface) => surface.name === name);
		expect(rows).toHaveLength(2);
		for (const row of rows) {
			expect(row.seedSettings).toBe("lists");
			expect(row.screen).toBe(name);
			expect(row.out).toBe(`${name}-${row.theme}-real.png`);
		}
	}
	const seeded = [...new Set(SURFACES.filter((surface) => surface.seedSettings).map((s) => s.name))].sort();
	expect(seeded).toEqual(["mcp-servers", "provider"]);
});

test("the batch runner forwards the declaration into the cell environment", () => {
	const source = readFileSync(new URL("./batch.ts", import.meta.url), "utf8");
	expect(source).toContain("PERCH_SEED_SETTINGS: s.seedSettings");
});

test("the fixture carries two distinct servers and two distinct accounts", () => {
	const fixture = JSON.parse(
		readFileSync(new URL("../../src/fixtures/lists.settings.json", import.meta.url), "utf8"),
	) as { mcpServers: Array<{ name: string }>; providers: Array<{ name: string }> };
	expect(fixture.mcpServers).toHaveLength(2);
	expect(fixture.providers).toHaveLength(2);
	expect(new Set(fixture.mcpServers.map((server) => server.name)).size).toBe(2);
	expect(new Set(fixture.providers.map((provider) => provider.name)).size).toBe(2);
});
