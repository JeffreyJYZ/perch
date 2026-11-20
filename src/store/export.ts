// Session export, stats and worktree move. Everything reads the append-only log;
// no index is kept, and an export never overwrites a file that already exists.

import { closeSync, openSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import type { AgentEvent, Item, SessionMeta } from "../protocol.ts";
import { sessionLogPath, sessionsDir } from "./paths.ts";
import { replay } from "./replay.ts";
import { readMeta, writeMeta } from "./session-files.ts";

export type ExportFormat = "markdown" | "json";

export interface SessionStats {
	turns: number;
	toolCalls: Record<string, number>;
	failedCalls: number;
	tokensIn: number;
	tokensOut: number;
	firstAt: number | null;
	lastAt: number | null;
}

const count = (value: unknown): number =>
	typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : 0;

/** Every event type, including `usage`, straight from the log. Torn lines are skipped. */
function logEvents(id: string): AgentEvent[] {
	let raw: string;
	try {
		raw = readFileSync(sessionLogPath(id), "utf8");
	} catch {
		return [];
	}
	const events: AgentEvent[] = [];
	for (const line of raw.split("\n")) {
		if (!line.trim()) continue;
		try {
			const value = JSON.parse(line) as Record<string, unknown>;
			if (
				typeof value.seq === "number" &&
				typeof value.at === "number" &&
				typeof value.type === "string"
			) {
				events.push(value as unknown as AgentEvent);
			}
		} catch {
			// A half-written tail is not an event.
		}
	}
	events.sort((a, b) => a.seq - b.seq);
	return events;
}

/** Resolve beside the log and refuse any id that would escape the sessions dir. */
function exportPath(id: string, format: ExportFormat): string {
	const dir = resolve(sessionsDir());
	const path = resolve(dir, `${id}.${format === "markdown" ? "md" : "json"}`);
	if (dirname(path) !== dir) {
		throw new Error(`refusing to export session "${id}": the path leaves the data dir.`);
	}
	return path;
}

function oneLine(text: string): string {
	return text.replace(/\s+/g, " ").trim().slice(0, 160);
}

function toolLine(item: Extract<Item, { kind: "tool" }>): string {
	const where = item.target ? ` ${item.target}` : "";
	return `tool ${item.name} [${item.status}]${where} — ${oneLine(item.output)}`;
}

/** The transcript as markdown. Tool calls are one line each, output collapsed. */
export function markdown(meta: SessionMeta, items: Item[]): string {
	const lines = [`# ${meta.title}`, ""];
	for (const item of items) {
		lines.push(item.kind === "tool" ? toolLine(item) : `${item.kind}: ${item.text}`);
		lines.push("");
	}
	return `${lines.join("\n").replace(/\n+$/, "")}\n`;
}

/**
 * Write the export with a create-only open: a path that exists is refused in one
 * sentence naming it, never truncated. Both formats are byte-stable for one log.
 */
export function exportSession(id: string, format: ExportFormat): { ok: true; path: string } {
	const path = exportPath(id, format);
	const meta = readMeta(id);
	if (format !== "markdown" && format !== "json") {
		throw new Error(
			`refusing to export session "${id}": unknown format "${format}"; use markdown or json.`,
		);
	}
	const events = logEvents(id);
	const body =
		format === "json"
			? `${JSON.stringify(events, null, 2)}\n`
			: markdown(meta, replay(events));
	let fd: number;
	try {
		fd = openSync(path, "wx");
	} catch (error) {
		if ((error as NodeJS.ErrnoException).code === "EEXIST") {
			throw new Error(
				`refusing to export session "${id}": "${path}" already exists; choose another name.`,
			);
		}
		throw error;
	}
	try {
		writeFileSync(fd, body, "utf8");
	} finally {
		closeSync(fd);
	}
	return { ok: true, path };
}

/** Counters computed from the log alone, with no stored index. */
export function stats(id: string): SessionStats {
	readMeta(id);
	const result: SessionStats = {
		turns: 0,
		toolCalls: {},
		failedCalls: 0,
		tokensIn: 0,
		tokensOut: 0,
		firstAt: null,
		lastAt: null,
	};
	for (const event of logEvents(id)) {
		if (result.firstAt === null) result.firstAt = event.at;
		result.lastAt = event.at;
		if (event.type === "item") {
			if (event.item.kind === "user") result.turns += 1;
			if (event.item.kind === "tool") {
				const name = event.item.name;
				result.toolCalls[name] = (result.toolCalls[name] ?? 0) + 1;
				if (event.item.status === "failed") result.failedCalls += 1;
			}
		} else if (event.type === "usage") {
			const usage = event.usage;
			result.tokensIn += count(usage.prompt) || count(usage.input) + count(usage.cacheRead);
			result.tokensOut += count(usage.output);
		}
	}
	return result;
}

/** Rebind the worktree after checking the directory and that no turn is running. */
export function moveSession(id: string, worktree: string, running: boolean): SessionMeta {
	const meta = readMeta(id);
	if (running) {
		throw new Error(
			`refusing to move session "${id}": a turn is running; wait for it to finish.`,
		);
	}
	if (!worktree) {
		throw new Error(`refusing to move session "${id}": enter a worktree directory.`);
	}
	let info;
	try {
		info = statSync(worktree);
	} catch {
		throw new Error(
			`refusing to move session "${id}": directory "${worktree}" does not exist.`,
		);
	}
	if (!info.isDirectory()) {
		throw new Error(`refusing to move session "${id}": "${worktree}" is not a directory.`);
	}
	meta.worktree = worktree;
	meta.updatedAt = Date.now();
	writeMeta(meta);
	return meta;
}
