import { afterEach, beforeEach, expect, test } from "bun:test";
import { listModels } from "../provider.ts";
import { capture, WIRE } from "./testing.ts";

const realFetch = globalThis.fetch;
let fake: ReturnType<typeof capture>;

beforeEach(() => {
	fake = capture();
});
afterEach(() => {
	fake.restore(realFetch);
});

test("listModels carries the provider's own vision statement, and leaves absence absent", async () => {
	fake.install(async () =>
		Response.json({
			data: [
				{ id: "v", vision: true },
				{ id: "t", vision: false },
				{ id: "m", input_modalities: ["text", "image_url"] },
				{ id: "x", modalities: ["text"] },
				{ id: "plain" },
			],
		}),
	);
	const models = await listModels(WIRE);
	const byId = new Map(models.map((model) => [model.id, model]));
	expect(byId.get("v")?.vision).toBe(true);
	expect(byId.get("t")?.vision).toBe(false);
	expect(byId.get("m")?.vision).toBe(true);
	expect(byId.get("x")?.vision).toBe(false);
	expect("vision" in byId.get("plain")!).toBe(false);
});
