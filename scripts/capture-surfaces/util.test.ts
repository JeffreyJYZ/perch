// The final table must never crash on a row from a native panel or a failed boot.
import { expect, test } from "bun:test";
import { printTable, type Row } from "./util.ts";

function table(rows: Row[]): string[] {
	const saved = console.log;
	const lines: string[] = [];
	console.log = (...args: unknown[]) => { lines.push(args.map(String).join(" ")); };
	try {
		printTable(rows);
	} finally {
		console.log = saved;
	}
	return lines;
}

test("a native-panel row with no accent prints an em dash in that column", () => {
	const rows = table([{
		surface: "preview", theme: "dark", path: "—", bytes: "—", dims: "—",
		evidence: "native-panel: no frame",
	} as Row]);
	expect(rows).toHaveLength(3);
	expect(rows[2]).toContain("preview");
	expect(rows[2].slice(25, 34)).toContain("—");
});

test("a row with no path and no frame prints every remaining column", () => {
	const rows = table([{
		surface: "settings", theme: "dark", accent: "green",
		evidence: "boot timeout: ui.state not dispatched within 8000ms",
	} as Row]);
	expect(rows[2]).toContain("settings");
	expect(rows[2]).toContain("boot timeout: ui.state not dispatched within 8000ms");
	expect(rows[2]).not.toContain("undefined");
});
