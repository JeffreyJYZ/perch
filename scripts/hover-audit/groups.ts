/** Report grouping helpers. Kept out of report.ts so both stay under the line cap. */
import type { Delta } from "./verdict.ts";

type Row = {
	theme: string;
	surface: string;
	tag: string;
	cls: string;
	label: string;
	verdict: string;
	focus?: { visible: boolean; delta: Delta[] };
};

const quoted = (finding: Row) => `\`${finding.tag}${finding.cls ? `.${finding.cls}` : ""}\` "${finding.label}"`;
const delta = (items: Delta[]) => items.map((item) => `${item.prop} ${item.before} -> ${item.after}`).join(" · ");

/** Native controls with no app hover rule: a method limit, not a defect. Grouped by class. */
export function platformLines(findings: Row[]): string[] {
	const groups = new Map<string, { finding: Row; count: number }>();
	for (const finding of findings) {
		const key = [finding.theme, finding.surface, finding.tag, finding.cls].join("|");
		const group = groups.get(key);
		if (group) group.count++;
		else groups.set(key, { finding, count: 1 });
	}
	return [...groups.values()].map(({ finding, count }) => {
		const name = `${finding.tag}${finding.cls ? `.${finding.cls}` : ""}`;
		return `- ${finding.theme}/${finding.surface} · \`${name}\` ×${count} — no app hover rule; platform paints hover`;
	});
}

/** Text fields are a pass, not a defect; group identical measured values so the report stays short. */
export function textFieldLines(findings: Row[]): string[] {
	const groups = new Map<string, { finding: Row; count: number }>();
	for (const finding of findings) {
		const focus = finding.focus;
		if (!focus) continue;
		const key = [finding.theme, finding.surface, finding.cls, finding.verdict, focus.visible, delta(focus.delta)].join("|");
		const group = groups.get(key);
		if (group) group.count++;
		else groups.set(key, { finding, count: 1 });
	}
	return [...groups.values()].map(({ finding, count }) => {
		const focus = finding.focus;
		if (!focus) return "";
		const label = count === 1 ? quoted(finding) : `\`${finding.tag}${finding.cls ? `.${finding.cls}` : ""}\` ×${count}`;
		const measured = focus.delta.length ? delta(focus.delta) : "no focus change";
		return `- ${finding.theme}/${finding.surface} · ${label} — hover ${finding.verdict} · focus-visible ${focus.visible} · ${measured}`;
	});
}
