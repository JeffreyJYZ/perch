// The page half: find the real transcript, pin it to its tail, warn once when absent.
import { expect, test } from "bun:test";
import { make } from "./test-dom.js";
import { BOTTOM_ACTION, TRANSCRIPT_ID, scrollTranscriptBottom } from "./transcript-bottom.js";

function docWith(node) {
	return {
		getElementById(id) {
			return id === TRANSCRIPT_ID ? node : null;
		},
	};
}

test("the action name and target node are the ones the backend parks", () => {
	expect(BOTTOM_ACTION).toBe("transcript.bottom");
	expect(TRANSCRIPT_ID).toBe("transcript");
});

test("scrolling lands on the last row and a second scroll is a no-op", () => {
	const node = make("div");
	node.scrollTop = 0;
	node.scrollHeight = 1800;
	const doc = docWith(node);
	const warnings = [];
	const warn = (line) => warnings.push(line);
	expect(scrollTranscriptBottom(doc, warn)).toBe(true);
	expect(node.scrollTop).toBe(1800);
	expect(scrollTranscriptBottom(doc, warn)).toBe(true);
	expect(node.scrollTop).toBe(1800);
	expect(warnings).toEqual([]);
});

test("a missing node draws one warning and changes nothing", () => {
	const warnings = [];
	const warn = (line) => warnings.push(line);
	expect(scrollTranscriptBottom(docWith(null), warn)).toBe(false);
	expect(scrollTranscriptBottom(undefined, warn)).toBe(false);
	expect(warnings).toEqual([
		"transcript.bottom: #transcript missing; nothing scrolled",
		"transcript.bottom: #transcript missing; nothing scrolled",
	]);
});
