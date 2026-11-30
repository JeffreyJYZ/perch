/** Markdown and console summary for the hover audit. One line per element, no hidden totals. */
import { platformLines, textFieldLines } from "./groups.ts";
import type { Theme } from "./selectors.ts";
import type { Delta, Finding } from "./verdict.ts";

export type ThemedFinding = Finding & { theme: Theme; surface: string };
export type ThemeReport = { theme: Theme; total: number; skipped: number; opened: string[]; findings: ThemedFinding[] };

const quoted = (finding: Finding) => `\`${finding.tag}${finding.cls ? `.${finding.cls}` : ""}\` "${finding.label}"`;
const delta = (items: Delta[]) => items.map((item) => `${item.prop} ${item.before} -> ${item.after}`).join(" · ");

function detail(finding: Finding): string {
	if (!finding.ownDelta.length && !finding.changes.length) return "no computed change in the element, ancestors or descendants";
	const own = finding.ownDelta.length ? delta(finding.ownDelta) : "";
	const children = finding.changes.slice(0, 3).map((item) => `${item.key}: ${delta(item.delta)}`);
	const more = finding.changes.length > 3 ? ` (+${finding.changes.length - 3} more nodes)` : "";
	return [own, ...children].filter(Boolean).join(" · ") + more;
}

export function counts(findings: Finding[]) {
	const at = (verdict: Finding["verdict"]) => findings.filter((finding) => finding.verdict === verdict).length;
	return {
		checked: findings.length,
		ok: at("ok"),
		noHover: at("no-hover"),
		forbidden: at("forbidden"),
		fill: at("fill-in-card"),
		focusOnly: at("focus-only"),
		platform: at("platform-painted"),
		notInteractive: at("not-interactive"),
		double: at("double-state"),
	};
}

export function summaryLine(reports: ThemeReport[], prefix = "hover"): string {
	const value = counts(reports.flatMap((report) => report.findings));
	return `${prefix}: ${value.checked} checked · ${value.ok} ok · ${value.noHover} no-hover · ${value.forbidden} forbidden · ${value.fill} fill-in-card · ${value.focusOnly} focus-only · ${value.platform} platform-painted · ${value.notInteractive} not-interactive · ${value.double} double-state`;
}

/** Passes: focus-only text fields, platform-painted native controls, non-interactive rows. */
export const isDefect = (finding: Finding) =>
	finding.verdict !== "ok" &&
	finding.verdict !== "focus-only" &&
	finding.verdict !== "platform-painted" &&
	finding.verdict !== "not-interactive";

export function nonOk(reports: ThemeReport[]): number {
	return reports.flatMap((report) => report.findings).filter(isDefect).length;
}

function table(reports: ThemeReport[]): string {
	const rows = reports.map((report) => {
		const value = counts(report.findings);
		return `| ${report.theme} | ${value.checked} | ${value.ok} | ${value.noHover} | ${value.forbidden} | ${value.fill} | ${value.focusOnly} | ${value.platform} | ${value.notInteractive} | ${value.double} | ${report.skipped} |`;
	});
	return [
		"| theme | checked | ok | no-hover | forbidden | fill-in-card | focus-only | platform-painted | not-interactive | double-state | skipped |",
		"| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |",
		...rows,
	].join("\n");
}

function coverage(reports: ThemeReport[]): string {
	return reports
		.map((report) => {
			const rows = report.opened.map((surface) => {
				const count = report.findings.filter((finding) => finding.surface === surface).length;
				return `${surface} ${count}`;
			});
			return `${report.theme} ${rows.join(" · ")}`;
		})
		.join("; ");
}

export function render(input: { commit: string; reports: ThemeReport[] }): string {
	const all = input.reports.flatMap((report) => report.findings);
	const offenders = all.filter(isDefect);
	const fields = all.filter((finding) => finding.focus);
	const active = all.filter((finding) => finding.active);
	const exempt = all.filter((finding) => finding.exempt);
	const rows = all.filter((finding) => finding.cls.includes("tr-item"));
	const withActions = rows.filter((finding) => finding.hasActions);
	const withoutActions = rows.filter((finding) => !finding.hasActions);
	const platform = all.filter((finding) => finding.verdict === "platform-painted");
	const passive = all.filter((finding) => finding.verdict === "not-interactive");
	const rowLine =
		`Transcript rows: ${withActions.filter((finding) => finding.verdict === "ok").length}/${withActions.length} with \`.tr-actions\` report ok; ` +
		`${withoutActions.filter((finding) => finding.verdict === "ok").length}/${withoutActions.length} without actions are disclosures that report ok; ` +
		`${withoutActions.filter((finding) => finding.verdict === "not-interactive").length}/${withoutActions.length} are inert.`;
	const lines = [
		"# Hover audit",
		"",
		`Commit \`${input.commit}\` · \`bun scripts/hover-audit.ts\` · 1440x900 · both themes · agent-browser CDP mouse.`,
		"",
		"Every visible interactive element is measured at rest, hovered with the browser's own pointer, and measured again.",
		"The delta covers `color`, `background-color`, `border-color`, `box-shadow`, `transform`, `opacity`, `text-decoration`, `cursor`;",
		"`background-image` is read as well so a gradient cannot hide behind the eight.",
		"",
		"A no-hover verdict requires the element, its ancestors and its whole subtree to stay unchanged;",
		"a child revealed by `opacity`, `visibility` or `display` is hover feedback, not a miss.",
		"",
		"During the pass the transcript viewport is capped at 300px so its tail-pin cannot undo `scrollIntoView`;",
		"element styles are untouched, and the cap is restored before the next surface. Reduced motion is emulated",
		"so scroll and transitions settle instantly; no colour or state rule reads it.",
		"",
		"## Rules",
		"",
		"- `no-hover`: only an app-styled interactive element whose element, ancestors and whole subtree are unchanged.",
		"- `focus-only`: a text field with no hover but a `:focus-visible` border, outline or ring change. A pass; a text field owes focus, not hover.",
		"- `platform-painted`: a native control with no app `:hover` rule. The platform painter owns its hover and computed style cannot see it; not a defect.",
		"- `not-interactive`: an inert row — no disclosure, click handler, button role or action holder (a transcript note, the scroll container); no hover owed. A `<details>` reasoning row is interactive without actions.",
		"- `fill-in-card`: a non-list row that fills inside a bordered container. List rows inside `[role=\"list\"]`, `[role=\"listbox\"]`, `ul`/`ol`, `.pick-list`, `.session-list` or `.file-list` are exempt: the fill is the pointer affordance.",
		"- `forbidden`: a hover box-shadow, gradient background or moving transform.",
		"",
		"## Totals",
		"",
		table(input.reports),
		"",
		`\`${summaryLine(input.reports)}\``,
		"",
		`Surfaces: ${coverage(input.reports)}.`,
		"",
		"## Non-ok",
		"",
		offenders.length ? "" : "None.",
		...offenders.map(
			(finding) =>
				`- ${finding.theme}/${finding.surface} · ${quoted(finding)} — **${finding.verdict}** · ${finding.reason} · ${detail(finding)}`,
		),
		"",
		"## Platform-painted",
		"",
		platform.length ? "" : "None.",
		...platformLines(platform),
		"",
		"## Not interactive",
		"",
		passive.length ? "" : "None.",
		...passive.map((finding) => `- ${finding.theme}/${finding.surface} · ${quoted(finding)} — ${finding.reason}`),
		"",
		rowLine,
		"",
		"## Text fields",
		"",
		fields.length ? "" : "No text field was visible.",
		...textFieldLines(fields),
		"",
		"## Active + hover",
		"",
		active.length ? "" : "No active element was visible.",
		...active.map((finding) => {
			const state =
				finding.verdict === "double-state"
					? `**double-state** · ${detail(finding)}`
					: `no second state · ${finding.ownDelta.length ? detail(finding) : "no hover paint over the marker"}`;
			return `- ${finding.theme}/${finding.surface} · ${quoted(finding)} — ${state}`;
		}),
		"",
		"## Exemptions",
		"",
		exempt.length ? "" : "None.",
		...exempt.map((finding) => `- ${finding.theme}/${finding.surface} · ${quoted(finding)} — ${finding.exempt}`),
		"",
		"## Scope",
		"",
		"Visible elements only: `skipped` counts hidden, clipped, sub-8px, `aria-disabled` and disabled elements.",
		"The pass opens the default rail, Files, the model picker, settings (one pass over every section) and the",
		"command palette (opened by its in-page chord, no OS key). No surface needs a live backend.",
		"",
	];
	return lines.join("\n");
}

export function printSummary(reports: ThemeReport[]): void {
	for (const report of reports) console.log(summaryLine([report], `hover ${report.theme}`));
	console.log(summaryLine(reports));
	console.log(`hover: ${nonOk(reports)} genuine defect(s)`);
}
