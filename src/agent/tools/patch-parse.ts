/** Unified-diff parser. Runs to completion before anything is read or written. */
export interface PatchOp {
	sign: " " | "+" | "-";
	text: string;
	noNewline?: boolean;
}

export interface PatchHunk {
	n: number;
	oldStart: number;
	oldCount: number;
	newStart: number;
	newCount: number;
	ops: PatchOp[];
	oldSeen: number;
	newSeen: number;
}

export interface PatchFile {
	path: string;
	action: "updated" | "created" | "deleted";
	hunks: PatchHunk[];
}

export class PatchParseError extends Error {}

const META = [
	"diff --git ",
	"index ",
	"new file mode ",
	"deleted file mode ",
	"old mode ",
	"new mode ",
	"similarity index ",
	"dissimilarity index ",
	"rename from ",
	"rename to ",
	"copy from ",
	"copy to ",
];

function pathOf(raw: string): string {
	const value = raw.split("\t")[0]?.trim() ?? "";
	if (value === "/dev/null") return value;
	return value.replace(/^[ab]\//, "");
}

function malformed(line: number): PatchParseError {
	return new PatchParseError(`patch refused: malformed diff at line ${line}`);
}

/** Parse every file and hunk first; a parse error means no file has been touched. */
export function parsePatch(diff: string): PatchFile[] {
	const lines = diff.replace(/\r\n?/g, "\n").split("\n");
	const files: PatchFile[] = [];
	let from: string | undefined;
	let current: PatchFile | undefined;
	let hunk: PatchHunk | undefined;

	const closeHunk = (): void => {
		if (!hunk) return;
		if (hunk.oldSeen !== hunk.oldCount || hunk.newSeen !== hunk.newCount) {
			throw new PatchParseError(
				`patch refused: hunk ${hunk.n} of ${current?.path} line count mismatch; no files changed`,
			);
		}
		hunk = undefined;
	};

	for (let i = 0; i < lines.length; i++) {
		const line = lines[i] ?? "";
		if (line.startsWith("--- ")) {
			closeHunk();
			if (from !== undefined) throw malformed(i + 1);
			from = pathOf(line.slice(4));
			continue;
		}
		if (line.startsWith("+++ ")) {
			if (from === undefined) throw malformed(i + 1);
			const to = pathOf(line.slice(4));
			const action =
				from === "/dev/null"
					? "created"
					: to === "/dev/null"
						? "deleted"
						: "updated";
			current = {
				path: to === "/dev/null" ? from : to,
				action,
				hunks: [],
			};
			files.push(current);
			from = undefined;
			continue;
		}
		const header = /^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/.exec(line);
		if (header) {
			closeHunk();
			if (!current) throw malformed(i + 1);
			hunk = {
				n: current.hunks.length + 1,
				oldStart: Number(header[1]),
				oldCount: header[2] === undefined ? 1 : Number(header[2]),
				newStart: Number(header[3]),
				newCount: header[4] === undefined ? 1 : Number(header[4]),
				ops: [],
				oldSeen: 0,
				newSeen: 0,
			};
			current.hunks.push(hunk);
			continue;
		}
		if (line.startsWith("\\ No newline at end of file")) {
			const last = hunk ? hunk.ops[hunk.ops.length - 1] : undefined;
			if (!last) throw malformed(i + 1);
			last.noNewline = true;
			continue;
		}
		const sign = line[0];
		if (hunk && (sign === " " || sign === "+" || sign === "-")) {
			hunk.ops.push({ sign, text: line.slice(1) });
			if (sign !== "+") hunk.oldSeen++;
			if (sign !== "-") hunk.newSeen++;
			continue;
		}
		if (
			line === "" &&
			hunk &&
			(hunk.oldSeen < hunk.oldCount || hunk.newSeen < hunk.newCount)
		) {
			hunk.ops.push({ sign: " ", text: "" });
			hunk.oldSeen++;
			hunk.newSeen++;
			continue;
		}
		if (line === "" && i === lines.length - 1) break;
		if (
			line.trim() === "" ||
			META.some((prefix) => line.startsWith(prefix))
		)
			continue;
		throw malformed(i + 1);
	}
	closeHunk();
	if (files.length === 0)
		throw new PatchParseError("patch refused: empty diff");
	return files;
}
