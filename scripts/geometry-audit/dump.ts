/** Read the geometry seam's own log lines. A missing dump is a result, never zero elements. */
export const ELEMENT_PREFIX = "geometry:element ";
export const DUMP_LINE = "geometry dump";

export type Rect = { x: number; y: number; w: number; h: number; right: number; bottom: number };
export type Scroll = { w: number; h: number; cw: number; ch: number };

export type ElementRecord = {
	i: number;
	parent: number;
	tag: string;
	id: string;
	classes: string[];
	role: string;
	align: string;
	text: string;
	rect: Rect;
	scroll: Scroll;
	style: Record<string, string>;
};

export type Violation = {
	surface: string;
	theme: string;
	element: string;
	rule: string;
	measured: string;
	expected: string;
};

type LogLine = { source?: string; event?: string; msg?: string };

/**
 * `bootSurface` reads the `crust dev` terminal log, whose lines are
 * `<stamp> INFO plugin log.write <message>`, not JSON. The page.console echo carries
 * the same message but is truncated, so only `log.write` rows are parsed. A JSON
 * `app.jsonl` line is accepted too, for a reader pointed at that file instead.
 */
export function parseDump(logText: string): ElementRecord[] {
	const byIndex = new Map<number, ElementRecord>();
	for (const line of logText.split("\n")) {
		if (!line.includes(ELEMENT_PREFIX)) continue;
		let message = "";
		if (line.trimStart().startsWith("{")) {
			try {
				const entry = JSON.parse(line) as LogLine;
				if (entry.source === "plugin" && entry.event === "log.write") message = entry.msg ?? "";
			} catch {
				continue;
			}
		} else if (line.includes(" log.write ")) {
			message = line.slice(line.indexOf(ELEMENT_PREFIX) + ELEMENT_PREFIX.length);
		}
		if (message.startsWith(ELEMENT_PREFIX)) message = message.slice(ELEMENT_PREFIX.length);
		if (!message.startsWith("{")) continue;
		try {
			const row = JSON.parse(message) as ElementRecord;
			if (Number.isInteger(row.i) && !byIndex.has(row.i)) byIndex.set(row.i, row);
		} catch {
			// A torn line is not an element; the count line still reports the total.
		}
	}
	return [...byIndex.values()].sort((a, b) => a.i - b.i);
}

/** The count the page reported, independent of how many lines survived the log. */
export function dumpCount(logText: string): number | undefined {
	const match = new RegExp(`${DUMP_LINE} (\\d+) elements`).exec(logText);
	return match ? Number(match[1]) : undefined;
}

/** Stable element identity for a report row: id, else tag plus class and a text hint. */
export function label(row: ElementRecord): string {
	if (row.id) return `#${row.id}`;
	const classes = row.classes.slice(0, 2).map((item) => `.${item}`).join("");
	const hint = row.text ? ` "${row.text.slice(0, 18)}"` : "";
	return `${row.tag}${classes}${hint}`;
}
