/** Restoration is skipped when the owner is already frontmost and counted when it is not. */
import { expect, mock, test } from "bun:test";
import { createRestorer, type Frontmost } from "./focus-restore.ts";

const OWNER: Frontmost = { name: "Brave Browser", bundleId: "com.brave.Browser" };

test("an already-frontmost owner is not activated", async () => {
	const focus = mock(async () => true);
	const notes: string[] = [];
	const restorer = createRestorer(OWNER, {
		frontmost: async () => OWNER,
		focus,
		note: (line) => void notes.push(line),
	});
	expect(await restorer.restore()).toBe(false);
	expect(focus).not.toHaveBeenCalled();
	expect(restorer.activations).toBe(0);
	expect(restorer.restores).toBe(1);
	expect(notes).toEqual(["restored frontmost Brave Browser"]);
});

test("a displaced owner is activated once per call and logged", async () => {
	const focus = mock(async () => true);
	const notes: string[] = [];
	let frontmost: Frontmost | null = { name: "perch-crust", bundleId: "app.crust.perch-crust" };
	const restorer = createRestorer(OWNER, {
		frontmost: async () => frontmost,
		focus,
		note: (line) => void notes.push(line),
	});
	expect(await restorer.restore()).toBe(true);
	frontmost = null;
	expect(await restorer.restore()).toBe(true);
	expect(focus).toHaveBeenCalledTimes(2);
	expect(restorer.activations).toBe(2);
	expect(restorer.restores).toBe(2);
	expect(notes).toEqual(["restored frontmost Brave Browser", "restored frontmost Brave Browser"]);
});

test("nothing is restored when the owner could not be recorded", async () => {
	const focus = mock(async () => true);
	const restorer = createRestorer(null, {
		frontmost: async () => OWNER,
		focus,
		note: () => {},
	});
	expect(await restorer.restore()).toBe(false);
	expect(focus).not.toHaveBeenCalled();
});
