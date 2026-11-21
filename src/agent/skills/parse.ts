/** One SKILL.md read: YAML-ish front matter, then a body. The body is data, never executed. */
import { readFileSync } from "node:fs";
import { basename, dirname } from "node:path";

export const SKILL_FILE = "SKILL.md";
export const MAX_BODY_BYTES = 64 * 1024;

export interface Skill {
	name: string;
	description?: string;
	body: string;
	path: string;
}

/** A file with no leading front-matter fence is passed over, never loaded under a guessed name. */
export function parseSkill(path: string): Skill | undefined {
	let text: string;
	try {
		text = readFileSync(path, "utf8");
	} catch {
		return undefined;
	}
	if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);
	const lines = text.split("\n");
	if (lines[0]?.trimEnd() !== "---") return undefined;
	let close = -1;
	for (let index = 1; index < lines.length; index++) {
		if (lines[index]!.trimEnd() === "---") {
			close = index;
			break;
		}
	}
	if (close === -1) return undefined;

	let name: string | undefined;
	let description: string | undefined;
	const front = lines.slice(1, close);
	for (let index = 0; index < front.length; index++) {
		const line = front[index]!;
		const colon = line.indexOf(":");
		if (colon === -1) continue;
		const key = line.slice(0, colon).trim().toLowerCase();
		const raw = line.slice(colon + 1).trim();
		const block = blockStyle(raw);
		if (block) {
			const { value, end } = readBlock(front, index, block);
			if (value !== "") {
				if (key === "name") name = value;
				else if (key === "description") description = value;
			}
			index = end - 1;
			continue;
		}
		const value = unquote(raw);
		if (value === "") continue;
		if (key === "name") name = value;
		else if (key === "description") description = value;
	}
	const body = lines.slice(close + 1).join("\n").trim();
	return { name: name ?? basename(dirname(path)), description, body: cut(body, path), path };
}

/** Take matching quotes off a front-matter value. */
function unquote(raw: string): string {
	const value = raw.trim();
	if (value.length >= 2) {
		const first = value[0];
		if ((first === '"' || first === "'") && first === value[value.length - 1]) {
			return value.slice(1, -1);
		}
	}
	return value;
}

/** `>`, `>-`, `>+`, `|`, `|-`, `|+` are block scalars; the chomp only says what happens to the tail. */
type Block = { style: ">" | "|"; keep: boolean };

function blockStyle(raw: string): Block | undefined {
	const match = /^([|>])([+-]?)(?:\s+#.*)?$/.exec(raw);
	if (!match) return undefined;
	return { style: match[1] === ">" ? ">" : "|", keep: match[2] === "+" };
}

/** Collect indented lines until the first key at column zero, then fold or keep their breaks. */
function readBlock(lines: string[], start: number, block: Block): { value: string; end: number } {
	const parts: string[] = [];
	let end = start + 1;
	let indent = -1;
	for (; end < lines.length; end++) {
		const line = lines[end]!;
		if (line.trim() === "") {
			parts.push("");
			continue;
		}
		const leading = line.length - line.trimStart().length;
		if (indent === -1) {
			if (leading === 0) break; // a front-matter key at column zero ends an empty block
			indent = leading;
		}
		if (leading < indent) break;
		parts.push(line.slice(indent).trimEnd());
	}
	if (!block.keep) while (parts.length > 0 && parts.at(-1) === "") parts.pop();
	let value = parts[0] ?? "";
	if (block.style === ">") {
		for (let index = 1; index < parts.length; index++) {
			const part = parts[index]!;
			value += part === "" ? "\n" : parts[index - 1] === "" ? part : ` ${part}`;
		}
	} else {
		value = parts.join("\n");
	}
	return { value, end };
}

/** A body over its share is cut on a character boundary, with the cut named in the text. */
function cut(body: string, path: string): string {
	const total = bytes(body);
	if (total <= MAX_BODY_BYTES) return body;
	let end = 0;
	let kept = 0;
	for (const char of body) {
		const size = bytes(char);
		if (kept + size > MAX_BODY_BYTES) break;
		kept += size;
		end += char.length;
	}
	return `${body.slice(0, end)}\n\n(${path} is ${total} bytes of body; only the first ${kept} were read because a skill may contribute ${MAX_BODY_BYTES} bytes. The rest was cut.)`;
}

function bytes(text: string): number {
	return Buffer.byteLength(text, "utf8");
}
