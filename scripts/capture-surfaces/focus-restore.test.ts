/** Human switches are adopted; only a change we caused triggers `open -a`. No OS calls in tests. */
import { expect, mock, test } from "bun:test";
import { createRestorer, type FocusIo, type Frontmost } from "./focus-restore.ts";

const OWNER: Frontmost = { name: "ghostty", bundleId: "com.mitchellh.ghostty" };
const HUMAN: Frontmost = { name: "Brave Browser", bundleId: "com.brave.Browser" };
const PROBE: Frontmost = { name: "perch-crust", bundleId: "app.crust.perch-crust" };

function io(now: () => Frontmost | null, focus = mock(async () => true)) {
	const notes: string[] = [];
	const api: FocusIo = {
		frontmost: async () => now(),
		focus,
		note: (line) => void notes.push(line),
	};
	return { api, focus, notes };
}

test("owner already frontmost is a no-op: no activation, no log", async () => {
	const { api, focus, notes } = io(() => OWNER);
	const restorer = createRestorer(OWNER, api);
	expect(await restorer.restore()).toBe(false);
	expect(focus).not.toHaveBeenCalled();
	expect(notes).toEqual([]);
	expect(restorer.activations).toBe(0);
});

test("a change we caused restores the owner and logs one line", async () => {
	const { api, focus, notes } = io(() => PROBE);
	const restorer = createRestorer(OWNER, api, PROBE);
	expect(await restorer.restore()).toBe(true);
	expect(focus).toHaveBeenCalledTimes(1);
	expect(focus).toHaveBeenCalledWith("ghostty");
	expect(notes).toEqual(["restored frontmost ghostty"]);
	expect(restorer.activations).toBe(1);
});

test("a human switch is adopted, never activated", async () => {
	const { api, focus, notes } = io(() => HUMAN);
	const restorer = createRestorer(OWNER, api);
	expect(await restorer.restore()).toBe(false);
	expect(focus).not.toHaveBeenCalled();
	expect(notes).toEqual(["frontmost now Brave Browser, this run sent 0 activations"]);
	expect(restorer.owner?.name).toBe("Brave Browser");
	expect(restorer.activations).toBe(0);
});

test("after adoption subsequent restores target the new app and stay silent", async () => {
	let now: Frontmost = HUMAN;
	const { api, focus, notes } = io(() => now);
	const restorer = createRestorer(OWNER, api);
	expect(await restorer.restore()).toBe(false);
	notes.length = 0;
	for (let i = 0; i < 3; i += 1) expect(await restorer.restore()).toBe(false);
	expect(focus).not.toHaveBeenCalled();
	expect(notes).toEqual([]);
	expect(restorer.activations).toBe(0);
	expect(restorer.restores).toBe(4);
});

test("a run with no switch behaves as before", async () => {
	const { api, focus, notes } = io(() => PROBE);
	const restorer = createRestorer(OWNER, api, PROBE);
	await restorer.restore();
	await restorer.restore();
	expect(focus).toHaveBeenCalledTimes(2);
	expect(notes).toEqual(["restored frontmost ghostty", "restored frontmost ghostty"]);
	expect(restorer.activations).toBe(2);
});

test("an unreadable frontmost never triggers `open -a`", async () => {
	const { api, focus } = io(() => null);
	const restorer = createRestorer(OWNER, api, PROBE);
	expect(await restorer.restore()).toBe(false);
	expect(focus).not.toHaveBeenCalled();
	expect(restorer.activations).toBe(0);
});
