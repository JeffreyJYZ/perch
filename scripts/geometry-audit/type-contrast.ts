/** Type-ladder and contrast rules. Prose means an element owning >= PROSE_CHARS of text. */
import {
	AA,
	AA_LARGE,
	LARGE_BOLD_PX,
	LARGE_PX,
	MAX_SIZES,
	PROSE_CHARS,
	PROSE_MIN,
	TYPE_LADDER,
} from "./constants.ts";
import { backdrop, contrast, over, parseColor } from "./color.ts";
import { hiddenSubtree, indexRows, label, type ElementRecord, type Violation } from "./dump.ts";

const num = (value: string | undefined): number => Number.parseFloat(value ?? "");

export function typeContrastRules(surface: string, theme: string, rows: ElementRecord[]): Violation[] {
	const out: Violation[] = [];
	const sizes = new Set<number>();
	const byId = indexRows(rows);
	for (const row of rows) {
		const size = num(row.style.fontSize);
		if (Number.isFinite(size) && size > 0) {
			sizes.add(Math.round(size * 10) / 10);
			if (!TYPE_LADDER.some((step) => Math.abs(step - size) <= 0.5))
				out.push({ surface, theme, element: label(row), rule: "type-ladder", measured: `${size}px`, expected: `ladder [${TYPE_LADDER.join(", ")}]` });
			const line = num(row.style.lineHeight);
			if (row.text.length >= PROSE_CHARS && Number.isFinite(line) && line > 0 && line / size < PROSE_MIN)
				out.push({ surface, theme, element: label(row), rule: "type-line", measured: `${(line / size).toFixed(2)}`, expected: `>= ${PROSE_MIN}` });
		}
		if (!row.text || hiddenSubtree(byId, row.i)) continue;
		const foreground = parseColor(row.style.color);
		const found = backdrop(byId, row.i);
		if (!foreground || !found || "unknown" in found) continue;
		const background = found.color;
		const ratio = contrast(over(foreground, background), background);
		const bold = num(row.style.fontWeight) >= 700 || /bold/i.test(row.style.fontWeight ?? "");
		const required = size >= LARGE_PX || (bold && size >= LARGE_BOLD_PX) ? AA_LARGE : AA;
		if (ratio + 0.05 < required)
			out.push({ surface, theme, element: label(row), rule: "contrast", measured: `${ratio.toFixed(2)}:1`, expected: `>= ${required}:1` });
	}
	if (sizes.size > MAX_SIZES)
		out.push({
			surface,
			theme,
			element: "<surface>",
			rule: "type-count",
			measured: `${sizes.size} sizes: ${[...sizes].sort((a, b) => a - b).join(", ")}px`,
			expected: `<= ${MAX_SIZES} distinct sizes`,
		});
	return out;
}

/** Text over a gradient/backdrop ancestor is indeterminate, not a contrast failure. */
export function unknownBackgrounds(rows: ElementRecord[]): string[] {
	const found = new Set<string>();
	const byId = indexRows(rows);
	for (const row of rows) {
		if (!row.text || hiddenSubtree(byId, row.i)) continue;
		const backdropValue = backdrop(byId, row.i);
		if (backdropValue && "unknown" in backdropValue) found.add(label(byId.get(backdropValue.unknown) ?? row));
	}
	return [...found];
}
