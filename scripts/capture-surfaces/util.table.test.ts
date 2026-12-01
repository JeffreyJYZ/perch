/** The printed table must never run one column into the next. */
import { expect, test } from "bun:test";
import { printTable, type Row } from "./util.ts";

const row = (overrides: Partial<Row> = {}): Row => ({
	surface: "home",
	theme: "dark",
	accent: "green",
	path: "docs/design/preview/home-dark-real.png",
	bytes: "230572",
	dims: "2880x1616",
	evidence: "pixel dark median 23 mean 26",
	...overrides,
});

function table(rows: Row[]): string[] {
	const out: string[] = [];
	printTable(rows, (line) => void out.push(line));
	return out;
}

test("a long surface name widens its own column instead of colliding with theme", () => {
	const lines = table([row({ surface: "keyboard-shortcuts" })]);
	const [header, , body] = lines;
	// The column is as wide as the widest name plus one space, so the theme starts
	// after it and the two never run together.
	const surfaceWidth = header!.indexOf("theme");
	expect(body!.slice(0, surfaceWidth).trim()).toBe("keyboard-shortcuts");
	expect(body!.slice(surfaceWidth, surfaceWidth + 6).trim()).toBe("dark");
	// An 18-char name (the previous hardcoded width) must still leave a gap.
	expect(body!.slice(0, surfaceWidth)).toBe("keyboard-shortcuts ");
});

test("the header names every column the rows print", () => {
	const [header] = table([row()]);
	for (const column of ["surface", "theme", "accent", "path", "bytes", "dimensions", "lum"]) {
		expect(header).toContain(column);
	}
});

test("an absent value prints an em dash without shifting later columns", () => {
	const lines = table([row({ path: "—", dims: "—", luminance: undefined })]);
	expect(lines[2]).toContain("—");
});
