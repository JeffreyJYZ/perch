/**
 * One short reason per failed surface. The evidence blob is a joined set of log lines, so using it
 * as the reason buried the actual cause; the FAIL line names the cause first and keeps the raw
 * evidence after it for diagnosis. A row is a success by its frame, never by its evidence text.
 */
import { NATIVE_PANEL } from "./surfaces.ts";
import { rowFailure, type Row } from "./util.ts";
export const OFF_SPACE = "window off active space (collection behavior 130)";

/** crust prints this once per window at creation; 0 means the window is not on the active Space. */
export function offActiveSpace(logText: string): boolean {
	return /on active space 0,/.test(logText);
}

const REASONS = [
	/capture failed: [^|]+/,
	new RegExp(OFF_SPACE.replace(/[()]/g, "\\$&")),
	/theme-pixel [^|]+/,
	/convergence: [^|]+/,
	/space (?:refused|not placed): [^|]+/,
	/boot timeout: [^|]+/,
	/budget exhausted[^|]*/,
	/needs-activation[^|]*/,
	/no-seam: [^|]+/,
	/copy failed: [^|]+/,
	/PROCESS LEFT: [^|]+/,
];

/** Extract the first named cause from a joined evidence string; never echo the whole blob. */
export function failureReason(evidence: string | undefined): string {
	const text = String(evidence ?? "").trim();
	if (!text) return "no frame";
	for (const pattern of REASONS) {
		const match = text.match(pattern);
		if (match) return match[0].trim();
	}
	const first = text.split("|")[0]!.trim();
	return first.length > 160 ? `${first.slice(0, 157)}…` : first || "no frame";
}

/** A copied frame, or an intentional non-frame surface, succeeded whatever its evidence contains. */
export function rowSucceeds(row: Row): boolean {
	return (
		row.path !== "—" || row.evidence.startsWith(NATIVE_PANEL) || row.evidence.startsWith("no-seam:")
	);
}

/** The matrix must fail when a selected surface produced no frame for any reason it
 * did not declare. `shoot.ts` already refuses to retry a `no-seam` row, which left a
 * misrouted screen green: this is the check that turns that silence into a failure. */
export function undeclaredNoSeam(rows: Row[], declared: ReadonlySet<string>): string[] {
	return rows
		.filter((row) => row.evidence.startsWith("no-seam:") && !declared.has(row.surface))
		.map((row) => `no-seam ${row.surface} ${row.theme}: ${failureReason(row.evidence)}`);
}

/** Classify one finished surface by its frame first; only a true failure gets a FAIL line. */
export function classifyFailure(
	label: string,
	row: Row,
	reason: string,
	attempts: number,
	elapsedMs: number,
): string {
	if (rowSucceeds(row)) return "";
	const text = reason || failureReason(row.evidence);
	return text ? failureLine(label, row.evidence || text, attempts, elapsedMs) : rowFailure(row);
}

/** The one FAIL line: named reason first, raw evidence second, attempt counts last. */
export function failureLine(
	label: string,
	evidence: string | undefined,
	attempts: number,
	elapsedMs: number,
): string {
	return `FAIL ${label}: ${failureReason(evidence)} | evidence: ${String(evidence ?? "").trim()} (${attempts}/3 attempts, ${elapsedMs}ms)`;
}
