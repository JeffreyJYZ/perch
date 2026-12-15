// A quiet day still shows its date; a busy day shows the header's number vocabulary.
import { readFileSync } from "node:fs";
import { expect, test } from "bun:test";
import { all, make, textOf } from "./test-dom.js";
import { INACTIVE_LINE, drawDays } from "./digest-dialog.js";
import { dateWindow, quietRunLabel } from "./digest-range.js";
import { compact, formatCost } from "./usage-format.js";

const CSS = readFileSync(new URL("./digest-dialog.css", import.meta.url), "utf8");
function rule(selector) {
	const clean = CSS.replace(/\/\*[\s\S]*?\*\//g, "");
	const blocks = [...clean.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({
		selector: m[1].trim().replace(/\s+/g, " "),
		body: m[2].trim(),
	}));
	const hit = blocks.find((b) => b.selector === selector);
	expect(hit).toBeDefined();
	return hit.body;
}

function render(days) {
	const previous = globalThis.document;
	globalThis.document = { createElement: make };
	try {
		const body = make("div");
		drawDays(globalThis.document, body, days);
		return body;
	} finally {
		globalThis.document = previous;
	}
}

test("an inactive day renders exactly one summary line and no zero rows", () => {
	const body = render([
		{ date: "2026-01-02", sessions: 0, userTurns: 0, assistantTurns: 0 },
	]);
	expect(all(body, "digest-day")).toHaveLength(0);
	expect(all(body, "digest-row")).toHaveLength(0);
	expect(all(body, "digest-empty").map(textOf)).toEqual([`${INACTIVE_LINE} · 2 Jan`]);
});

test("three or more inactive days collapse into one range line", () => {
	const days = ["2026-11-30", "2026-11-29", "2026-11-25"].map((date) => ({
		date, sessions: 0, userTurns: 0, assistantTurns: 0,
	}));
	const body = render(days);
	const lines = all(body, "digest-empty").map(textOf);
	expect(all(body, "digest-day")).toHaveLength(0);
	expect(all(body, "digest-row")).toHaveLength(0);
	expect(lines).toEqual([quietRunLabel(days.map((day) => day.date), INACTIVE_LINE)]);
	expect(lines[0]).toBe("No activity · 25–30 Nov");
});

test("quiet range labels handle a month boundary", () => {
	expect(quietRunLabel(["2026-12-02", "2026-11-30"], INACTIVE_LINE))
		.toBe("No activity · 30 Nov – 2 Dec");
});

// Both states name the same digest span, and that span contains the day shown.
const SHOWN = "2026-12-15";
const span = () => Array.from({ length: 7 }, (_, i) => `2026-12-${String(15 - i).padStart(2, "0")}`);
const quietSpan = () => span().map((date) => ({ date, sessions: 0, userTurns: 0, assistantTurns: 0 }));

test("a day with activity renders rows and no No activity line; window 9–15 Dec includes 15 Dec", () => {
	const days = quietSpan();
	days[0] = {
		date: SHOWN, sessions: 1, userTurns: 1, assistantTurns: 2,
		tokensIn: 118400, tokensOut: 2400, cost: 0.42,
	};
	const body = render(days);
	const window = dateWindow(days.map((day) => day.date));
	expect(window).toBe("9–15 Dec"); // quoted window, includes the day shown, 15 Dec
	expect(window).toContain("15 Dec");
	expect(textOf(body)).toContain(SHOWN);
	expect(all(body, "digest-row").map(textOf)).toEqual([
		"sessions1", "user turns1", "assistant turns2",
		`tokens in${compact(118400)}`, `tokens out${compact(2400)}`,
		`cost${formatCost(0.42)}`,
	]);
	expect(all(body, "digest-empty")).toHaveLength(0);
});

test("a day without activity renders the line and no rows; window 9–15 Dec includes 15 Dec", () => {
	const days = quietSpan();
	const body = render(days);
	const window = dateWindow(days.map((day) => day.date));
	expect(window).toBe("9–15 Dec"); // quoted window, includes the day shown, 15 Dec
	expect(window).toContain("15 Dec");
	expect(all(body, "digest-row")).toHaveLength(0);
	expect(all(body, "digest-empty").map(textOf)).toEqual([`${INACTIVE_LINE} · ${window}`]);
	expect(textOf(all(body, "digest-empty")[0])).toContain("15 Dec");
});

test("a day with activity keeps its breakdown and names no quiet window in its body", () => {
	const busy = {
		date: "2026-01-03", sessions: 2, userTurns: 3, assistantTurns: 4,
		tokensIn: 118400, tokensOut: 2400, cost: 0.42,
	};
	const body = render([{ date: "2026-01-04", sessions: 0 }, busy]);
	const days = all(body, "digest-day");
	expect(days).toHaveLength(1);
	expect(all(body, "digest-empty")).toHaveLength(0);
	expect(all(days[0], "digest-row").map(textOf)).toEqual([
		"sessions2", "user turns3", "assistant turns4",
		`tokens in${compact(busy.tokensIn)}`,
		`tokens out${compact(busy.tokensOut)}`,
		`cost${formatCost(busy.cost)}`,
	]);
});

test("per-day token and cost strings match the shared header formatter", () => {
	const values = { date: "2026-01-05", tokensIn: 118400, tokensOut: 2400, cost: 0.42 };
	const rows = all(render([values]), "digest-row").map(textOf);
	expect(rows).toContain(`tokens in${compact(values.tokensIn)}`);
	expect(rows).toContain(`tokens out${compact(values.tokensOut)}`);
	expect(rows).toContain(`cost${formatCost(values.cost)}`);
});

test("the gap below the last row uses spacing tokens, not a one-off pixel value", () => {
	expect(rule(".digest-day")).toContain("padding: var(--p-space-2) 0 var(--p-space-1)");
	expect(rule(".digest-dialog-body")).toContain("padding-block-end: var(--p-space-1)");
	expect(rule(".digest-more")).toContain("margin-block: var(--p-space-1) var(--p-space-4)");
});
