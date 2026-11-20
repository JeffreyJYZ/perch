// Session import: read a JSON export, validate its shape before any write, then
// mint a brand-new session holding its events. The source file is only ever read,
// so import never overwrites and the export stays byte-identical.

import { readFileSync, statSync } from "node:fs";
import type { AgentEvent } from "../protocol.ts";
import { append, create } from "./session.ts";

export interface ImportResult {
	ok: true;
	id: string;
}

interface ParsedExport {
	events: AgentEvent[];
	title?: string;
}

/** The same three fields the export writes for every event. */
function isEvent(value: unknown): value is AgentEvent {
	if (value === null || typeof value !== "object") return false;
	const event = value as Record<string, unknown>;
	return (
		typeof event.seq === "number" &&
		typeof event.at === "number" &&
		typeof event.type === "string"
	);
}

/**
 * Accept the raw array `session.export --json` writes, or a wrapper object with
 * an `events` array and an optional `meta.title`. Null on anything else, so a
 * text file or a foreign JSON shape is one refusal sentence away.
 */
function parseExport(raw: string): ParsedExport | null {
	let value: unknown;
	try {
		value = JSON.parse(raw);
	} catch {
		return null;
	}
	let events: unknown;
	let title: string | undefined;
	if (Array.isArray(value)) {
		events = value;
	} else if (value !== null && typeof value === "object" && "events" in value) {
		const object = value as Record<string, unknown>;
		events = object.events;
		const meta = object.meta;
		if (meta !== null && typeof meta === "object") {
			const named = (meta as Record<string, unknown>).title;
			if (typeof named === "string") title = named;
		}
	} else {
		return null;
	}
	if (!Array.isArray(events) || !events.every(isEvent)) return null;
	return { events: events as AgentEvent[], title };
}

/** Validate first, then create: a fresh id is minted so nothing is overwritten. */
export function importSession(path: string): ImportResult {
	if (!path) throw new Error("session.import needs a path");
	let info;
	try {
		info = statSync(path);
	} catch {
		throw new Error(`"${path}" is not a file`);
	}
	if (!info.isFile()) throw new Error(`"${path}" is not a file`);
	const parsed = parseExport(readFileSync(path, "utf8"));
	if (!parsed) throw new Error(`"${path}" is not a perch session export`);
	if (parsed.events.length === 0) throw new Error(`"${path}" holds no events`);
	const meta = create("", parsed.title ?? "Imported session");
	for (const event of parsed.events) append(meta.id, event);
	return { ok: true, id: meta.id };
}
