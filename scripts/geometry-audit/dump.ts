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

/** Only `log.write` rows from the plugin carry our message; the page.console echo is a duplicate. */
export function parseDump(logText: string): ElementRecord[] {
	const byIndex = new Map<number, ElementRecord>();
	for (const line of logText.split("\n")) {
		if (!line.includes(ELEMENT_PREFIX)) continue;
		try {
			const entry = JSON.parse(line) as LogLine;
			if (entry.source !== "plugin" || entry.event !== "log.write") continue;
			const message = entry.msg ?? "";
			if (!message.startsWith(ELEMENT_PREFIX)) continue;
			const row = JSON.parse(message.slice(ELEMENT_PREFIX.length)) as ElementRecord;
			if (Number.isInteger(row.i) && !byIndex.has(row.i)) byIndex.set(row.i, row);
		} catch {
			// A torn log line is not an element. The count line still reports the total.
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
