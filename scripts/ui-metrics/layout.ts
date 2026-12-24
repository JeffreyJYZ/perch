/** Box arithmetic for the three layout items. Values come from app CSS + a font file. */
import { readFileSync } from "node:fs";
import { fontLine, first, last, number, resolveVars, rule } from "./css.ts";

type Tokens = Map<string, string>;

/** Advance of the default monospace face, measured from its own hmtx table. */
export function monoAdvance(): number {
	const buf = readFileSync("/System/Library/Fonts/SFNSMono.ttf");
	const count = buf.readUInt16BE(4);
	const tables = new Map<string, number>();
	for (let i = 0; i < count; i += 1) {
		const at = 12 + 16 * i;
		tables.set(buf.toString("ascii", at, at + 4), buf.readUInt32BE(at + 8));
	}
	const head = tables.get("head");
	const hhea = tables.get("hhea");
	const hmtx = tables.get("hmtx");
	if (head === undefined || hhea === undefined || hmtx === undefined) throw new Error("SFNSMono tables missing");
	const units = buf.readUInt16BE(head + 18);
	const advance = buf.readUInt16BE(hmtx);
	return advance / units;
}

export type ChipRow = { label: string; left: number; right: number; y: number };

/** Wrap the module-rendered chip labels inside the rail's declared content box. */
export function chipWrap(labels: string[], tokens: Tokens, css: string, advance: number) {
	const view = rule(css, ".app .session-view");
	const chip = rule(css, ".app .session-view-segment, .app .session-archive-chip, .app .session-pin-chip");
	const width = number(tokens.get("--p-rail-width") ?? "", tokens);
	const inset = number(last(view.padding), tokens);
	const contentRight = width - inset;
	const font = number(chip["font-size"], tokens);
	const trackingEm = Number.parseFloat(resolveVars(chip["letter-spacing"], tokens));
	const tracking = trackingEm * font;
	const padding = number(last(chip.padding), tokens);
	const border = number(first(chip.border), tokens);
	const gap = number(last(view.gap), tokens);
	const rowGap = number(first(view.gap), tokens);
	const chipWidth = (label: string) => label.length * (font * advance + tracking) + 2 * (padding + border);
	const rows: ChipRow[] = [];
	let x = inset;
	let y = 0;
	for (const label of labels) {
		const measured = chipWidth(label);
		if (x + measured > contentRight) {
			x = inset;
			y += number(chip.height, tokens) + rowGap;
		}
		rows.push({ label, left: x, right: x + measured, y });
		x += measured + gap;
	}
	const gaps = rows.flatMap((row, i) =>
		rows[i + 1]?.y === row.y ? [rows[i + 1]!.left - row.right] : [],
	);
	return {
		rows,
		contentRight,
		rowCount: new Set(rows.map((row) => row.y)).size,
		minGap: gaps.length ? Math.min(...gaps) : 0,
		font,
		tracking,
	};
}

export type RowMetrics = { height: number; content: number; headroom: number; title: number; sub: number; border: number };

/** Row height vs the two stacked text lines, with the more specific rule winning. */
export function sessionRow(tokens: Tokens, rail: string, sub: string, sidebar: string): RowMetrics {
	const row = rule(rail, ".app .session-list li.session-row");
	const height = number(row.height, tokens);
	const border = number(first(rule(sidebar, ".session-list li.session-row").border), tokens);
	const titleFont = number(rule(rail, ".app .session-title")["font-size"], tokens);
	const titleScale = number(rule(sub, ".session-list .session-label .session-title")["line-height"], tokens);
	const subFont = number(rule(sub, ".session-sub")["font-size"], tokens);
	const subScale = number(rule(sub, ".session-list .session-label > span:last-child")["line-height"], tokens);
	const title = titleFont * titleScale;
	const contentLine = subFont * subScale;
	return { height, content: title + contentLine, headroom: height - 2 * border - title - contentLine, title, sub: contentLine, border };
}

export type PickerParts = Record<string, number>;

/** Empty picker: head + copy + gap + hint + action + insets + borders. */
export function pickerHeight(tokens: Tokens, overlay: string, dialog: string, picker: string, base: string) {
	const panel = rule(overlay, ".p-panel");
	const headRule = rule(overlay, ".p-panel-head");
	const dialogHead = rule(dialog, ".p-dialog-head");
	const title = rule(dialog, ".p-dialog-title");
	const close = rule(dialog, ".p-dialog-close");
	const body = rule(overlay, ".p-panel-body");
	const empty = rule(overlay, ".p-overlay .p-empty");
	const copy = rule(overlay, ".p-overlay .p-empty-copy");
	const hint = rule(overlay, ".p-overlay .p-empty-hint");
	const folder = rule(picker, ".project-folder");
	const panelBody = rule(picker, ".p-panel.project-panel .p-panel-body");
	const projectEmpty = rule(picker, ".p-panel.project-panel .project-empty");
	const border = number(first(panel.border), tokens);
	const headPad = 2 * number(first(headRule.padding), tokens);
	const headRulePx = number(first(headRule["border-bottom"]), tokens);
	const headContent = Math.max(
		number(dialogHead["min-height"] ?? dialogHead["height"], tokens),
		number(fontLine(title.font), tokens),
		number(close["block-size"], tokens),
	);
	const bodyPad = 2 * number(first(panelBody.padding), tokens);
	const copyLine = number(fontLine(copy.font), tokens);
	const hintLine = number(fontLine(hint.font), tokens);
	const gap = number(empty.gap, tokens);
	const emptyPad = number(projectEmpty["padding-block"], tokens);
	const actionFont = number(folder["font-size"], tokens);
	const inheritedLine = Number.parseFloat(fontLine(rule(base, "body").font));
	const actionLine = inheritedLine * actionFont;
	const actionBorder = 2 * number(first(folder.border), tokens);
	const actionPad = 2 * number(first(folder.padding), tokens);
	const actionMargin = number(first(folder.margin), tokens);
	const action = actionBorder + actionPad + actionLine;
	const foot = rule(picker, ".p-panel.project-panel .p-panel-foot").display === "none" ? 0 : 0;
	const parts: PickerParts = {
		head: headContent + headPad,
		headRule: headRulePx,
		copy: copyLine,
		gap,
		hint: hintLine,
		emptyPad,
		actionGap: actionMargin,
		action,
		bodyInset: bodyPad,
		borders: 2 * border,
		foot,
	};
	parts.total = Object.values(parts).reduce((sum, value) => sum + value, 0);
	return parts;
}
