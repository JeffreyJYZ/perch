/** Markdown and console summary for the hover audit. One line per element, no hidden totals. */
import type { Delta, Finding } from "./verdict.ts";
import type { Theme } from "./selectors.ts";

export type ThemedFinding = Finding & { theme: Theme; surface: string };
export type ThemeReport = { theme: Theme; total: number; skipped: number; opened: string[]; findings: ThemedFinding[] };

const quoted = (finding: Finding) => `\`${finding.tag}${finding.cls ? `.${finding.cls}` : ""}\` "${finding.label}"`;
const delta = (items: Delta[]) => items.map((item) => `${item.prop} ${item.before} -> ${item.after}`).join(" · ");

function detail(finding: Finding): string {
	if (!finding.ownDelta.length && !finding.changes.length) return "no computed change in the eight properties";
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
		double: at("double-state"),
	};
}

export function summaryLine(reports: ThemeReport[], prefix = "hover"): string {
	const value = counts(reports.flatMap((report) => report.findings));
	return `${prefix}: ${value.checked} checked · ${value.ok} ok · ${value.noHover} no-hover · ${value.forbidden} forbidden · ${value.fill} fill-in-card`;
}

export function nonOk(reports: ThemeReport[]): number {
	return reports.flatMap((report) => report.findings).filter((finding) => finding.verdict !== "ok").length;
}

function table(reports: ThemeReport[]): string {
	const rows = reports.map((report) => {
		const value = counts(report.findings);
		return `| ${report.theme} | ${value.checked} | ${value.ok} | ${value.noHover} | ${value.forbidden} | ${value.fill} | ${value.double} | ${report.skipped} |`;
	});
	return [
		"| theme | checked | ok | no-hover | forbidden | fill-in-card | double-state | skipped |",
		"| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |",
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
	const offenders = all.filter((finding) => finding.verdict !== "ok");
	const active = all.filter((finding) => finding.active);
	const exempt = all.filter((finding) => finding.exempt);
	const lines = [
		"# Hover audit",
		"",
		`Commit \`${input.commit}\` · \`bun scripts/hover-audit.ts\` · 1440x900 · both themes · agent-browser CDP mouse.`,
		"",
		"Every visible interactive element is measured at rest, hovered with the browser's own pointer, and measured again.",
		"The delta covers `color`, `background-color`, `border-color`, `box-shadow`, `transform`, `opacity`, `text-decoration`, `cursor`;",
		"`background-image` is read as well so a gradient cannot hide behind the eight.",
		"",
		"During the pass the transcript viewport is capped at 300px so its tail-pin cannot undo `scrollIntoView`;",
		"element styles are untouched, and the cap is restored before the next surface.",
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
		"Visible elements only: `skipped` counts hidden, clipped, sub-8px and disabled elements. The pass opens the",
		"default rail, the Files pane and the model picker. Settings and the command palette stay closed, so their",
		"rows are outside these totals; that is a scope limit, not a pass.",
		"",
	];
	return lines.join("\n");
}

export function printSummary(reports: ThemeReport[]): void {
	for (const report of reports) console.log(summaryLine([report], `hover ${report.theme}`));
	console.log(summaryLine(reports));
	console.log(`hover: ${nonOk(reports)} non-ok element(s)`);
}
