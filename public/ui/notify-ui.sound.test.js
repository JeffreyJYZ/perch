// Sound edges at the notifier seam. No app, no AudioContext, no network: a fake
// player records chime/tone calls and a fake visibility stands in for the window.
import { expect, test } from "bun:test";
import { createNotifier, mount } from "./notify-ui.js";

function harness({ visibility = "visible", settings = {} } = {}) {
	const played = { done: 0, fail: 0 };
	const sound = {
		playDone() { played.done += 1; },
		playFail() { played.fail += 1; },
	};
	const calls = [];
	let state = visibility;
	const crust = {
		async invoke(namespace, command, args) {
			calls.push([namespace, command, args]);
			return undefined;
		},
	};
	const sessions = [{ id: "s1", title: "One" }];
	const ctx = {
		state: {
			settings,
			get(key) {
				if (key === "sessions") return sessions;
				if (key === "activeId") return "s1";
				return undefined;
			},
		},
	};
	const notifier = createNotifier({ crust, sound, visibility: () => state });
	return {
		notifier,
		ctx,
		played,
		notifyCalls: () => calls.filter(([ns, cmd]) => ns === "notification" && cmd === "notify"),
	};
}

const running = (seq) => ({ type: "status", turn: "running", seq });
const idle = (seq) => ({ type: "status", turn: "idle", seq });
const failed = (seq) => ({ type: "note", text: "turn failed: boom", seq });

test("a foreground done edge plays the chime once but skips the OS notification", async () => {
	const h = harness({ visibility: "visible", settings: { soundOnDone: true } });
	h.notifier.onStatus(running(1), h.ctx);
	h.notifier.onStatus(idle(2), h.ctx);
	await Bun.sleep(0);
	expect(h.played.done).toBe(1);
	expect(h.played.fail).toBe(0);
	expect(h.notifyCalls()).toEqual([]);
});

test("a failed turn plays the low tone in the foreground, never the chime", () => {
	const h = harness({ visibility: "visible", settings: { soundOnFail: true, soundOnDone: true } });
	h.notifier.onStatus(running(1), h.ctx);
	h.notifier.onEvent(failed(2), h.ctx);
	h.notifier.onStatus(idle(3), h.ctx);
	expect(h.played.fail).toBe(1);
	expect(h.played.done).toBe(0);
	expect(h.notifyCalls()).toEqual([]);
});

test("soundOnFail defaults on and a hidden failed turn still skips nothing", async () => {
	const h = harness({ visibility: "hidden", settings: {} });
	h.notifier.onStatus(running(1), h.ctx);
	h.notifier.onEvent(failed(2), h.ctx);
	h.notifier.onStatus(idle(3), h.ctx);
	await Bun.sleep(0);
	expect(h.played.fail).toBe(1);
	expect(h.played.done).toBe(0);
	expect(h.notifyCalls()).toHaveLength(1);
});

test("both toggles off plays nothing at a done edge or a failed turn", async () => {
	const h = harness({ visibility: "hidden", settings: { soundOnDone: false, soundOnFail: false } });
	h.notifier.onStatus(running(1), h.ctx);
	h.notifier.onStatus(idle(2), h.ctx);
	h.notifier.onStatus(running(3), h.ctx);
	h.notifier.onEvent(failed(4), h.ctx);
	h.notifier.onStatus(idle(5), h.ctx);
	await Bun.sleep(0);
	expect(h.played).toEqual({ done: 0, fail: 0 });
	expect(h.notifyCalls()).toHaveLength(2);
});

test("a repeated idle event at one boundary plays the chime only once", () => {
	const h = harness({ settings: { soundOnDone: true } });
	h.notifier.onStatus(running(1), h.ctx);
	h.notifier.onStatus(idle(2), h.ctx);
	h.notifier.onStatus(idle(3), h.ctx);
	expect(h.played.done).toBe(1);
});

test("a repeated failure note at one seq plays the low tone only once", () => {
	const h = harness({ settings: {} });
	h.notifier.onEvent(failed(2), h.ctx);
	h.notifier.onEvent(failed(2), h.ctx);
	expect(h.played.fail).toBe(1);
});

test("mount forwards failure notes as well as status through the state fold", () => {
	const h = harness({ settings: { soundOnFail: true } });
	const applied = [];
	h.ctx.state.applyEvents = (events) => applied.push(...events);
	h.ctx.state.apply = () => {};
	mount(h.ctx, {
		crust: { invoke: async () => undefined },
		visibility: () => "visible",
		sound: {
			playDone() { h.played.done += 1; },
			playFail() { h.played.fail += 1; },
		},
	});
	h.ctx.state.applyEvents([running(1), failed(2), idle(3)]);
	expect(applied).toHaveLength(3);
	expect(h.played.fail).toBe(1);
	expect(h.played.done).toBe(0);
});
