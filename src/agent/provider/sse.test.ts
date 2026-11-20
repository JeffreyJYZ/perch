import { describe, expect, it } from "bun:test";
import { SseDecoder } from "./sse";

const enc = new TextEncoder();

describe("SseDecoder", () => {
	it("emits an event only when its blank line arrives, across byte slices", () => {
		const decoder = new SseDecoder();
		const first = 'data: {"a":1}\r\n: ping\n eve';
		const second = 'nt: ignore\ndata: {"a":1}\n\n';
		expect(decoder.feed(enc.encode(first))).toEqual([]);
		expect(decoder.feed(enc.encode(second))).toEqual(['{"a":1}\n{"a":1}']);
	});

	it("joins multiple data lines and splits multibyte characters", () => {
		const decoder = new SseDecoder();
		const bytes = enc.encode("data: hé\n");
		const cut = bytes.indexOf(0xc3) + 1;
		expect(decoder.feed(bytes.subarray(0, cut))).toEqual([]);
		const rest = new Uint8Array([...bytes.subarray(cut), ...enc.encode("data: llo\n\n")]);
		expect(decoder.feed(rest)).toEqual(["hé\nllo"]);
	});

	it("flushes an unterminated final line at end of body", () => {
		const decoder = new SseDecoder();
		expect(decoder.feed(enc.encode("data: tail"))).toEqual([]);
		expect(decoder.finish()).toEqual(["tail"]);
	});
});
