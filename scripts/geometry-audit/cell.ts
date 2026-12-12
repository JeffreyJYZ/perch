import { connectTestApp } from "crust/test";
import { readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const app = await connectTestApp();

const evidenceDir = (() => {
	try {
		const root = join(process.cwd(), ".crust", "test");
		const entries = readdirSync(root)
			.map((name) => ({ name, path: join(root, name) }))
			.filter((entry) => statSync(entry.path).isDirectory())
			.sort((a, b) => (a.name < b.name ? 1 : -1));
		return entries[0]?.path ?? join(root, "(none)");
	} catch {
		return join(process.cwd(), ".crust", "test", "(none)");
	}
})();

let found = false;
let count: number | undefined;
let tapped = false;
const deadline = Date.now() + 90_000;
while (Date.now() < deadline) {
	try {
		const result = await app.console();
		const entries = (result as { entries?: Array<{ level?: string; args?: unknown[] }> }).entries ?? [];
		if (entries.length > 0) tapped = true;
		for (const entry of entries) {
			const text = JSON.stringify(entry.args ?? []);
			const match = /geometry dump (\d+) elements/.exec(text);
			if (match) {
				found = true;
				count = Number(match[1]);
				break;
			}
		}
	} catch {
		// transient: retry
	}
	if (found) break;
	await new Promise((resolve) => setTimeout(resolve, 500));
}

app.close();

if (!tapped) {
	console.error("cell: console tap is not hooked (no entries)");
	process.exit(1);
}
if (!found || count === undefined) {
	console.error("cell: no geometry dump found in app console");
	process.exit(1);
}
if (!Number.isFinite(count) || count <= 0) {
	console.error(`cell: dump did not parse (count=${count})`);
	process.exit(1);
}
console.log(`cell: dump found, elements=${count}`);
console.log(`cell: evidence dir ${evidenceDir}`);
process.exit(0);