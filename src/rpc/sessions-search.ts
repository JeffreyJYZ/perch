// Global search over every session's append-only log. Read-only: no event, no
// write, no second index. Tool payloads and reasoning are skipped by default —
// the person's words and the assistant's answer are what they look for.
import type { AgentEvent, Item } from "../protocol.ts";
import { list } from "../store/session.ts";
import { readEvents } from "../store/session-files.ts";

/** At most this many hits leave the backend; the remainder is counted, never hidden. */
export const SESSION_SEARCH_CAP = 40;
/** Long lines are clipped around the match so one answer cannot flood the overlay. */
export const MAX_LINE = 240;
const CONTEXT = 60;

export type HitSource = "title" | "user" | "assistant" | "note" | "reasoning" | "tool";

export interface SearchHit {
	id: string;
	title: string;
	worktree: string;
	source: HitSource;
	/** The matched line, clipped around the match when it is long. */
	line: string;
	/** Unix milliseconds from the matching event, or the session's createdAt for a title. */
	at: number;
	/** Case-insensitive index of the query inside `line`, for the page's <mark>. */
	start: number;
}

export interface SessionSearchAnswer {
	ok: true;
	hits: SearchHit[];
	total: number;
	more: number;
}

export interface SearchOptions {
	includeTool?: boolean;
	includeReasoning?: boolean;
}

/** Which durable items carry searchable prose. Deltas are drafts, not answers. */
function lineOf(item: Item, options: SearchOptions): { text: string; source: HitSource } | undefined {
	if (item.kind === "user" || item.kind === "assistant" || item.kind === "note") {
		return { text: item.text, source: item.kind };
	}
	if (item.kind === "reasoning" && options.includeReasoning) {
		return { text: item.text, source: "reasoning" };
	}
	if (item.kind === "tool" && options.includeTool) {
		return { text: [item.name, item.target, item.output].filter(Boolean).join(" "), source: "tool" };
	}
	return undefined;
}

function eventLine(event: AgentEvent, options: SearchOptions): { text: string; source: HitSource } | undefined {
	if (event.type === "item") return lineOf(event.item, options);
	if (event.type === "note") return { text: event.text, source: "note" };
	return undefined;
}

/** Clip around the match and shift `start` so the highlight stays on the query. */
function clip(text: string, start: number): { line: string; start: number } {
	if (text.length <= MAX_LINE) return { line: text, start };
	const left = Math.max(0, start - CONTEXT);
	return { line: text.slice(left, left + MAX_LINE), start: start - left };
}

/** Case-insensitive literal search across every session, newest session first. */
export function searchSessions(query: string, options: SearchOptions = {}): SessionSearchAnswer {
	const needle = typeof query === "string" ? query.trim().toLowerCase() : "";
	if (!needle) return { ok: true, hits: [], total: 0, more: 0 };
	const all: SearchHit[] = [];
	for (const meta of list()) {
		const push = (text: string, source: HitSource, at: number): void => {
			const start = text.toLowerCase().indexOf(needle);
			if (start < 0) return;
			const shown = clip(text, start);
			all.push({
				id: meta.id,
				title: meta.title,
				worktree: meta.worktree,
				source,
				line: shown.line,
				at,
				start: shown.start,
			});
		};
		push(meta.title, "title", meta.createdAt);
		for (const event of readEvents(meta.id).events) {
			const found = eventLine(event, options);
			if (found) push(found.text, found.source, event.at);
		}
	}
	const hits = all.slice(0, SESSION_SEARCH_CAP);
	return { ok: true, hits, total: all.length, more: all.length - hits.length };
}

/** The page command. Query strings only; the optional flags stay off unless asked. */
export function sessionSearchCommand(args: Record<string, unknown>): SessionSearchAnswer {
	return searchSessions(typeof args.query === "string" ? args.query : "", {
		includeTool: args.includeTool === true,
		includeReasoning: args.includeReasoning === true,
	});
}
