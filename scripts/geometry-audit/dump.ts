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
	href: string;
	align: string;
	hidden: boolean;
	ariaHidden: string;
	tabindex: string;
	disabled: boolean;
	authoredMargin: string;
	text: string;
	rect: Rect;
	scroll: Scroll;
	style: Record<string, string>;
};

/**
 * The standard a11y hiding idiom: a <=1px box in both axes, a `clip`/`clip-path`
 * mask, or an `sr-only`/`visually-hidden` class. Such an element has no visual
 * geometry to measure — its offscreen box and -1px margin are deliberate — so it
 * is classified once here and withheld from every rule.
 */
export function a11yHidden(row: ElementRecord): boolean {
	const masked = (value: string | undefined): boolean =>
		typeof value === "string" && !["auto", "none"].includes(value.trim().toLowerCase());
	return (
		(row.rect.w <= 1 && row.rect.h <= 1) ||
		masked(row.style.clip) ||
		masked(row.style.clipPath) ||
		row.classes.some((name) => name === "sr-only" || name === "visually-hidden")
	);
}

/** `i` is the stable dump identity; array positions change after filtering. */
export function indexRows(rows: ElementRecord[]): Map<number, ElementRecord> {
	return new Map(rows.map((row) => [row.i, row]));
}

/** A hidden attribute or aria-hidden on the element or any ancestor hides its whole subtree. */
export function hiddenSubtree(byId: Map<number, ElementRecord>, i: number): boolean {
	let cursor = i;
	const seen = new Set<number>();
	while (cursor >= 0 && !seen.has(cursor)) {
		seen.add(cursor);
		const row = byId.get(cursor);
		if (!row) return false;
		if (row.hidden || row.ariaHidden.trim().toLowerCase() === "true") return true;
		cursor = row.parent;
	}
	return false;
}

/** Focusable on purpose: `tabindex="-1"` and platform-disabled controls are not targets. */
export function notATarget(row: ElementRecord): boolean {
	return row.disabled || row.tabindex.trim() === "-1";
}

export function partitionRows(rows: ElementRecord[]): { kept: ElementRecord[]; ignored: number } {
	const kept = rows.filter((row) => !a11yHidden(row));
	return { kept, ignored: rows.length - kept.length };
}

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
		} else if (line.includes(ELEMENT_PREFIX)) {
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
