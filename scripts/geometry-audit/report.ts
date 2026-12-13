/** Compact markdown: one table per surface, representative rows, and full counts. */
import { GRID_EXCEPTIONS } from "./constants.ts";
import type { Violation } from "./dump.ts";
import { rowLabel, SHRINK_SHARE, shrinkWarning, tally, unmeasuredReason } from "./verdict.ts";

export type SurfaceRun = {
	surface: string;
	theme: string;
	count: number;
	harness?: number;
	dumpCount?: number;
	/** Harness signals kept at measure time; an unmeasured row names them. */
	signals?: string[];
	/** Why a zero-element row is zero by design (native panel, no-seam screen). */
	declared?: string;
	ignoredA11y?: number;
	gridEdgeBefore?: number;
	gridEdgeAfter?: number;
	unknownBackground?: string[];
	scrollOverflow?: number;
	computedOffset?: number;
	spacingMixed?: number;
	/** Settings sections only: each section's separator count for the head band. */
	separators?: {
		sections: number;
		/** Every head found, including sub-headings that share a section. */
		heads: number;
		banded: number;
		perSection: { section: string; rules: number; at: string }[];
		/** Heads that share a section with an earlier head, named so they are not silent. */
		subHeads?: string[];
		/** Roots with no head→row band to count, printed so a gap is never silent. */
		skipped?: string[];
	};
	violations: Violation[];
	evidence: string;
};

/** Two example rows per surface keep the whole report under the 200-line cap. */
const LIMIT = 2;
const cell = (value: string): string => value.replace(/\|/g, "\\|").replace(/\n/g, " ");

function breakdown(violations: Violation[]): string {
	const counts = new Map<string, number>();
	for (const violation of violations) counts.set(violation.rule, (counts.get(violation.rule) ?? 0) + 1);
	return [...counts.entries()]
		.map(([rule, count]) => `${rule} ${count}`)
		.join(", ");
}

function row(violation: Violation): string {
	const surface = `${violation.surface} (${violation.theme})`;
	return `| ${cell(surface)} | ${cell(violation.element)} | ${cell(violation.rule)} | ${cell(violation.measured)} | ${cell(violation.expected)} |`;
}

/** A partial run is labelled as one: a truncated baseline must never read as complete. */
export type Partiality = { measured: number; expected: number; reason: string };

export function renderReport(
	runs: SurfaceRun[],
	commit: string,
	flags = "none (full baseline)",
	partial?: Partiality,
	previous: Map<string, number> = new Map(),
): string {
	const counts = tally(runs, previous);
	const total = counts.violations;
	const ignored = runs.reduce((sum, run) => sum + (run.ignoredA11y ?? 0), 0);
	const unknownTotal = runs.reduce((sum, run) => sum + (run.unknownBackground?.length ?? 0), 0);
	const scrollTotal = runs.reduce((sum, run) => sum + (run.scrollOverflow ?? 0), 0);
	const offsetTotal = runs.reduce((sum, run) => sum + (run.computedOffset ?? 0), 0);
	const mixedTotal = runs.reduce((sum, run) => sum + (run.spacingMixed ?? 0), 0);
	const exceptions = GRID_EXCEPTIONS.map((item) => `${item.value}px ${item.token} (${item.why})`).join("; ");
	const lines = [
		"# Geometry baseline",
		"",
		...(partial
			? [
					`> **PARTIAL — not a baseline.** ${partial.measured}/${partial.expected} rows measured. ${partial.reason}`,
					"",
				]
			: []),
		`Commit \`${commit}\` · \`PERCH_GEOMETRY=1\` seam · \`scripts/geometry-audit.ts\` · ${runs.length} surfaces · **${total} violations** · **${counts.unmeasured} unmeasured** · **${counts.warnings} warnings** · harness **${counts.harness}** · ignored:a11y-hidden **${ignored}** · unknown-background **${unknownTotal}** · scroll-overflow **${scrollTotal}** · computed-offset **${offsetTotal}** · spacing-mixed **${mixedTotal}** (none scored). Lower is better.`,
		`Verdicts: **violations** means the UI broke a rule; **unmeasured** means the harness could not see the UI (zero elements, named per row) and fails the run; **warnings** means a real measurement shrank under ${Math.round(SHRINK_SHARE * 100)}% of the previous committed count and is listed with both numbers, never failed; **harness** counts leftover processes, capture and dump mismatches.`,
		`Flags: ${flags}. A partial flag set is a scratch run, never the committed baseline.`,
		"",
		"Method: offscreen boot via `crust.probe.config.ts` (`activation: \"none\"`, `window.capture`, unchanged focus, process baseline gate scoped to this run's paths); page walks its own DOM and logs one JSON line per element, then `geometry dump <n>`.",
		"Exclusion `ignored:a11y-hidden`: a <=1px box in both axes, a `clip`/`clip-path` mask, or `sr-only`/`visually-hidden` is the standard a11y hiding idiom. It renders no visual geometry, so its offscreen box and -1px margin cannot break grid, spacing, hit-target, overflow, clipping, contrast or type rules. Counted separately, never as a violation or a measured element.",
		`Grid exceptions (named, never implicit): ${exceptions}. 1px is the hairline token, 2px the accent rule; 3/5/6/10px are the text-row optical pads in home.css, settings-pane.css, file-tree.css and transcript.css that keep 13px text on a 4px baseline. No other value passes the grid rule.`,
		"Calibration `grid-edge`: only block-container children of a content column, compared to that column's own content box at +/-0.5px. Inline text runs inside centred containers are not block containers; before/after counts are per surface.",
		"Calibration `spacing`: only block/flex/grid/inline-flex/inline-grid boxes form groups; inline text runs and inline-block boxes are not layout rows. A parent whose direct children differ in tag, role or class family goes to `spacing-mixed` — section boundaries and internal row patterns are not a repeated-gap group. `margin` is scored only when a same-origin stylesheet declares a literal value; undeclared margins are skipped, and `auto`/percent/calc offsets go to `computed-offset` instead of the score.",
		"Calibration `clipping`: children past a scroll container (`overflow: auto|scroll`) are expected and counted as `scroll-overflow`, outside the score; clipping is only an `overflow: hidden|clip` ancestor cutting content, or an element whose own scrollHeight exceeds clientHeight while hidden.",
		"Calibration `hit-target`: only button, a[href], input, select, textarea, the listed roles and focusable tabindex are targets; descendant spans, svgs and labels are not. Harness failures (missing dump/capture, leftover processes, focus changes) are counted separately, never scored.",
		"`separator`: a settings section head draws the hairline that closes its band, and the first content row below it must not draw a second. The rule counts painted horizontal borders that a non-control container spans the section's own content box with, whose centre lies between the head's baseline and the first row's top; rules within 0.75px are one edge. More than one is a finding. A control's own box edge is not a separator, so inputs, selects, buttons and textareas are never counted, and a nested inset that does not span the content box is not one either. Two legal 1px hairlines 12px apart pass every other rule here — each is on the 4px grid and inside its own container — so only this count can see the doubling. The count is head bands out of every head found: a section may own a sub-heading (Model owns Enabled models), so that head is named as extra rather than folded into the section count.",
		"`contrast`: hidden subtrees skipped; a gradient/backdrop-filter ancestor yields `unknown-background` (listed) instead of a pass or fail.",
		"Prose is an element owning 40+ characters; contrast composites text colour over the nearest opaque ancestor. Counts are complete; tables show up to two examples per surface.",
		"",
	];
	for (const run of runs) {
		lines.push(`## ${run.surface} (${run.theme})`, "");
		const detail = run.violations.length ? ` · ${breakdown(run.violations)}` : "";
		const unknowns = run.unknownBackground ?? [];
		const unknownText = ` · unknown-background ${unknowns.length}${unknowns.length ? ` [${unknowns.slice(0, 2).join(", ")}]` : ""}`;
		lines.push(`Elements ${run.count}${run.dumpCount === undefined ? " / no count line" : ` / reported ${run.dumpCount}`} · harness ${run.harness ?? 0} · ignored:a11y-hidden ${run.ignoredA11y ?? 0} · grid-edge ${run.gridEdgeBefore ?? 0}→${run.gridEdgeAfter ?? 0}${unknownText} · scroll-overflow ${run.scrollOverflow ?? 0} · computed-offset ${run.computedOffset ?? 0} · spacing-mixed ${run.spacingMixed ?? 0} · violations **${run.violations.length}**${detail}. ${run.evidence}`, "");
		const unmeasured = unmeasuredReason(run);
		if (unmeasured) {
			lines.push(`**UNMEASURED** — ${unmeasured.replace(/^unmeasured: /, "")}`, "");
			continue;
		}
		const shrink = shrinkWarning(run, previous.get(rowLabel(run)));
		if (shrink) lines.push(`Warning — ${shrink.replace(/^shrink: /, "")}`, "");
		if (run.declared) lines.push(`Declared: ${run.declared}.`, "");
		if (run.separators) {
			const list = run.separators.perSection
				.map((item) => `${item.section} ${item.rules}${item.rules > 1 ? " **FAIL**" : ""}`)
				.join(" · ");
			const skipped = run.separators.skipped ?? [];
			const gap = skipped.length ? ` · no band ${skipped.join(", ")}` : "";
			const sub = run.separators.subHeads ?? [];
			const extra = sub.length ? ` · extra heads ${sub.join(", ")}` : "";
			// Head bands out of every head found: a section may own a sub-heading, so
			// section roots are printed as their own number rather than the denominator.
			lines.push(
				`Separators: ${run.separators.banded}/${run.separators.heads} head bands counted · ${run.separators.sections} sections${extra} · ${list || "none countable"}${gap}.`,
				"",
			);
		}
		if (!run.violations.length) {
			lines.push("No violations.", "");
			continue;
		}
		lines.push("| surface | element | rule | measured | expected |", "| --- | --- | --- | --- | --- |");
		for (const violation of run.violations.slice(0, LIMIT)) lines.push(row(violation));
		lines.push("");
	}
	return `${lines.join("\n")}\n`;
}
