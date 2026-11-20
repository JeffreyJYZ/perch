import { expect, test } from "bun:test";
import { LIMITS, TYPES, acceptFiles, readImage, validate, visionRefusal } from "./attach.js";

const file = (name, type, size, bytes = "QUJD") => ({ name, type, size, bytes });
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

class FakeReader {
	readAsDataURL(input) {
		this.result = `data:${input.type};base64,${input.bytes}`;
		queueMicrotask(() => this.onload?.());
	}
}

test("caps and types are the stated numbers", () => {
	expect(LIMITS).toEqual({ bytes: 10 * 1024 * 1024, files: 4 });
	expect(TYPES).toEqual(["image/png", "image/jpeg", "image/gif", "image/webp"]);
});

test("validate refuses an unsupported type and names the file", () => {
	const result = validate([file("pic.svg", "image/svg+xml", 10)], 0);
	expect(result.accepted).toEqual([]);
	expect(result.refusal).toContain('"pic.svg"');
	expect(result.refusal).toContain("unsupported image type");
});

test("validate refuses a file over 10 MiB", () => {
	const result = validate([file("big.png", "image/png", LIMITS.bytes + 1)], 0);
	expect(result.accepted).toEqual([]);
	expect(result.refusal).toContain('"big.png"');
	expect(result.refusal).toContain("10 MiB limit");
});

test("validate refuses a fifth image and accepts four", () => {
	expect(validate([file("five.png", "image/png", 10)], 4).refusal).toBe(
		"Only 4 images per prompt.",
	);
	const four = Array.from({ length: 4 }, (_, i) => file(`p${i}.png`, "image/png", 10));
	expect(validate(four, 0)).toEqual({ accepted: four, refusal: "" });
});

test("readImage splits a data URL into media type and base64 bytes", async () => {
	const previous = globalThis.FileReader;
	globalThis.FileReader = FakeReader;
	try {
		expect(await readImage(file("s.png", "image/png", 4, "AAEC"))).toEqual({
			name: "s.png",
			mediaType: "image/png",
			bytes: "AAEC",
		});
	} finally {
		globalThis.FileReader = previous;
	}
});

test("acceptFiles stages bytes and counts in-flight reads toward the cap", async () => {
	const previous = globalThis.FileReader;
	globalThis.FileReader = FakeReader;
	try {
		const state = { attachments: [], loading: 0 };
		let redrawn = 0;
		const notes = [];
		acceptFiles([file("a.png", "image/png", 4), file("b.png", "image/jpeg", 4)], state, (t) => notes.push(t), () => redrawn++);
		expect(state.loading).toBe(2);
		expect(redrawn).toBeGreaterThan(0);
		await settle();
		expect(state.loading).toBe(0);
		expect(state.attachments.map((a) => a.name)).toEqual(["a.png", "b.png"]);
		expect(notes).toEqual([""]);
	} finally {
		globalThis.FileReader = previous;
	}
});

test("vision refusal names the model when it did not state vision support", () => {
	const models = [{ id: "acme/vision", vision: true }, { id: "acme/text", vision: false }];
	expect(visionRefusal("acme/vision", models)).toBe("");
	expect(visionRefusal("acme/text", models)).toContain('"acme/text" does not state it');
	expect(visionRefusal("acme/unknown", models)).toContain('"acme/unknown" does not state it');
});
