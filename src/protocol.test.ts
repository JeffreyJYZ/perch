import { expect, test } from "bun:test";
import {
	ATTACHMENT_LIMITS,
	COMMANDS,
	IMAGE_MEDIA_TYPES,
	dataUrl,
	imagePart,
	isImageMediaType,
	promptContent,
	statedVision,
	visionRefusal,
	type Attachment,
} from "./protocol.ts";

const shot: Attachment = { name: "shot.png", mediaType: "image/png", bytes: "AAEC" };

test("one attachment becomes one image_url part beside the text", () => {
	expect(dataUrl(shot)).toBe("data:image/png;base64,AAEC");
	expect(imagePart(shot)).toEqual({
		type: "image_url",
		image_url: { url: "data:image/png;base64,AAEC" },
	});
	expect(promptContent("look", [shot])).toEqual([
		{ type: "text", text: "look" },
		{ type: "image_url", image_url: { url: "data:image/png;base64,AAEC" } },
	]);
});

test("no attachments keeps plain string content", () => {
	expect(promptContent("look")).toBe("look");
	expect(promptContent("look", [])).toBe("look");
});

test("caps and media types are the stated contract", () => {
	expect(ATTACHMENT_LIMITS).toEqual({ bytes: 10 * 1024 * 1024, files: 4 });
	expect(IMAGE_MEDIA_TYPES).toEqual(["image/png", "image/jpeg", "image/gif", "image/webp"]);
	expect(isImageMediaType("image/png")).toBe(true);
	expect(isImageMediaType("image/svg+xml")).toBe(false);
});

test("the page can reach every command the handlers provide", () => {
	for (const name of ["prompt", "diff", "compact", "undo"] as const) {
		expect(COMMANDS).toContain(name);
	}
});

test("the page can invoke the sessions, jobs and unread commands", () => {
	for (const name of [
		"session.export",
		"session.import",
		"session.stats",
		"session.move",
		"jobs",
		"unread.list",
		"unread.seen",
	] as const) {
		expect(COMMANDS, `${name} is not in the list the page reads`).toContain(name);
	}
});

test("vision refusal names the model", () => {
	expect(visionRefusal("acme/gpt-x")).toBe(
		'Images need a model whose provider states vision support; "acme/gpt-x" does not state it.',
	);
});

test("statedVision reads a stated flag or modalities, else stays undefined", () => {
	expect(statedVision({ vision: true })).toBe(true);
	expect(statedVision({ vision: false })).toBe(false);
	expect(statedVision({ input_modalities: ["text", "image"] })).toBe(true);
	expect(statedVision({ modalities: ["text"] })).toBe(false);
	expect(statedVision({ id: "x" })).toBeUndefined();
	expect(statedVision(null)).toBeUndefined();
});
