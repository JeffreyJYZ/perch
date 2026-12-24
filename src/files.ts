/**
 * File browsing inside one session's worktree. A page-supplied path is resolved
 * lexically, then again through realpath(), and refused if either steps outside
 * the worktree. Symlinks get the same check, so a link cannot reach a neighbor.
 */
import { closeSync, lstatSync, openSync, readSync, readdirSync, realpathSync, statSync } from "node:fs";
import { isAbsolute, join, relative, resolve, sep } from "node:path";
import * as sessions from "./store/session.ts";

export const MAX_FILE_BYTES = 4 * 1024 * 1024;
export const MAX_READ_BYTES = 512 * 1024;
const SNIFF_BYTES = 8 * 1024;

export interface Entry {
	name: string;
	kind: "dir" | "file" | "link";
	size: number;
}
export interface FileList {
	path: string;
	entries: Entry[];
}
export interface FileText {
	path: string;
	text: string;
	bytes: number;
	truncated: boolean;
}

interface Located {
	real: string;
	display: string;
	requested: string;
}

function outside(requested: string): Error {
	return new Error(`"${requested}" is outside the session worktree.`);
}

function escapes(rel: string): boolean {
	return rel === ".." || rel.startsWith(`..${sep}`) || isAbsolute(rel);
}

/** Two checks: the literal path and the path after every symlink is resolved. */
function locate(id: string, requested: string): Located {
	const root = realpathSync(sessions.open(id).meta.worktree);
	const absolute = resolve(root, requested);
	if (escapes(relative(root, absolute))) throw outside(requested);
	let real = absolute;
	// A missing path is left to the caller; confinement was already proven above.
	try {
		real = realpathSync(absolute);
	} catch {
		// no-op
	}
	if (escapes(relative(root, real))) throw outside(requested);
	const rel = relative(root, real);
	return { real, display: rel === "" ? "." : rel.split(sep).join("/"), requested };
}

export function listFiles(id: string, requested = "", showHidden = false): FileList {
	const found = locate(id, requested);
	const stat = statSync(found.real, { throwIfNoEntry: false });
	if (!stat || !stat.isDirectory()) return { path: found.display, entries: [] };
	const entries: Entry[] = [];
	for (const name of readdirSync(found.real)) {
		if (name === "." || name === "..") continue;
		if (!showHidden && name.startsWith(".")) continue;
		const info = lstatSync(join(found.real, name));
		const kind = info.isDirectory() ? "dir" : info.isSymbolicLink() ? "link" : "file";
		entries.push({ name, kind, size: info.size });
	}
	entries.sort((a, b) => {
		if (a.kind === "dir" && b.kind !== "dir") return -1;
		if (b.kind === "dir" && a.kind !== "dir") return 1;
		return a.name.localeCompare(b.name);
	});
	return { path: found.display, entries };
}

export function readFile(id: string, requested: string): FileText {
	const found = locate(id, requested);
	const stat = statSync(found.real, { throwIfNoEntry: false });
	if (!stat || !stat.isFile()) throw new Error(`"${found.requested}" is not a file.`);
	// Refuse the oversized one before opening it: no bytes leave the backend.
	if (stat.size > MAX_FILE_BYTES) {
		const mib = (stat.size / (1024 * 1024)).toFixed(1);
		throw new Error(`"${found.requested}" is ${mib} MiB; files above 4 MiB are not opened.`);
	}
	const count = Math.min(stat.size, MAX_READ_BYTES);
	const buffer = Buffer.alloc(count);
	const fd = openSync(found.real, "r");
	try {
		readSync(fd, buffer, 0, count, 0);
	} finally {
		closeSync(fd);
	}
	if (buffer.subarray(0, Math.min(SNIFF_BYTES, count)).includes(0)) {
		throw new Error(`"${found.requested}" is a binary file.`);
	}
	return {
		path: found.display,
		text: buffer.toString("utf8"),
		bytes: count,
		truncated: stat.size > MAX_READ_BYTES,
	};
}
