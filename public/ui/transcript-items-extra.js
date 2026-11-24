// Fixture/live items whose payload lives outside `text`: read/code carry `code`,
// diff carries `diff`, thinking carries `text` plus a streaming flag, error carries
// `message` and `exit`. The generic `text` builder made all four blank boxes.
import { codeBlock, diffBlock, errorBlock, thinkingRow } from "./transcript-skin-rows.js";

export const EXTRA_KINDS = ["read", "code", "diff", "thinking", "error"];

export function fixtureRow(item, doc) {
	switch (item?.kind) {
		case "read":
		case "code":
			return { node: codeBlock(item, doc) };
		case "diff":
			return { node: diffBlock(item, doc) };
		case "thinking":
			return { node: thinkingRow(item, doc), text: item.text ?? "" };
		case "error":
			return { node: errorBlock(item, doc) };
		default:
			return null;
	}
}
