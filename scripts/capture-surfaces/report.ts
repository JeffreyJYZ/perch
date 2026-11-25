/** Report routing: one table, written to stdout or to the single `--report` file. */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { printTable, type Row } from "./util.ts";

/** Stdout form of the summary; report probes call `writeCaptureReport` instead. */
export function printSummary(
	rows: Row[],
	failures: string[],
	summary: string[],
	code: number,
	frames: number,
): void {
	printTable(rows);
	for (const failure of failures)
		console.error(failure.startsWith("FAIL ") ? failure : `FAIL ${failure}`);
	for (const line of summary.slice(0, 4)) console.log(line);
	console.log(`exit ${code} (${frames} frames)`);
}

/** One `--report` probe writes the table and its verdict to that path, nothing into the repo. */
export function writeCaptureReport(
	reportPath: string,
	rows: Row[],
	summary: string[],
	failures: string[],
): void {
	const table: string[] = [];
	printTable(rows, (line) => void table.push(line));
	mkdirSync(dirname(reportPath), { recursive: true });
	writeFileSync(reportPath, [...summary, ...table, "", ...failures].join("\n") + "\n", "utf8");
}
