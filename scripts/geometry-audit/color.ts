/** Colour arithmetic for the contrast rule. Computed styles are rgb()/rgba() on this host. */
import type { ElementRecord } from "./dump.ts";

export type RGBA = { r: number; g: number; b: number; a: number };

export function parseColor(value: string | undefined): RGBA | undefined {
	if (!value) return undefined;
	const text = value.trim();
	const hex = /^#([0-9a-f]{6})$/i.exec(text);
	if (hex) {
		const n = Number.parseInt(hex[1], 16);
		return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255, a: 1 };
	}
	const parts = /^rgba?\(([^)]+)\)$/i.exec(text);
	if (!parts) return undefined;
	const nums = parts[1]
		.replace(/\//g, " ")
		.split(/[\s,]+/)
		.filter(Boolean)
		.map((item) => (item.endsWith("%") ? (Number.parseFloat(item) * 255) / 100 : Number.parseFloat(item)));
	if (nums.length < 3 || nums.slice(0, 3).some((n) => !Number.isFinite(n))) return undefined;
	return { r: nums[0], g: nums[1], b: nums[2], a: nums[3] === undefined ? 1 : nums[3] };
}

/** Composite a possibly translucent foreground over an opaque background. */
export function over(fg: RGBA, bg: RGBA): RGBA {
	const a = fg.a;
	return {
		r: fg.r * a + bg.r * (1 - a),
		g: fg.g * a + bg.g * (1 - a),
		b: fg.b * a + bg.b * (1 - a),
		a: 1,
	};
}

function channel(value: number): number {
	const c = value / 255;
	return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

export function luminance(color: RGBA): number {
	return 0.2126 * channel(color.r) + 0.7152 * channel(color.g) + 0.0722 * channel(color.b);
}

/** WCAG contrast ratio of two opaque colours. */
export function contrast(a: RGBA, b: RGBA): number {
	const x = luminance(a);
	const y = luminance(b);
	return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

export type Backdrop = { color: RGBA } | { unknown: number } | undefined;

/** A gradient or backdrop-filter makes the effective background indeterminate. */
function indeterminate(row: { style: Record<string, string> }): boolean {
	const image = (row.style.backgroundImage ?? "").trim().toLowerCase();
	const filters = [row.style.backdropFilter, row.style.webkitBackdropFilter]
		.map((value) => (value ?? "").trim().toLowerCase())
		.filter(Boolean);
	return (image !== "" && image !== "none") || filters.some((value) => value !== "none");
}

/**
 * Walk recorded ancestors to the first opaque background. A gradient or backdrop
 * encountered first is reported as unknown, never guessed as a flat colour.
 */
export function backdrop(byId: Map<number, ElementRecord>, i: number): Backdrop {
	let cursor = i;
	const seen = new Set<number>();
	while (cursor >= 0 && !seen.has(cursor)) {
		seen.add(cursor);
		const row = byId.get(cursor);
		if (!row) return undefined;
		if (indeterminate(row)) return { unknown: cursor };
		const color = parseColor(row.style.backgroundColor);
		if (color && color.a >= 0.99) return { color };
		cursor = row.parent;
	}
	return undefined;
}
