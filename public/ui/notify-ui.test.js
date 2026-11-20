// Turn-done notifications at the status-event seam. No app launch, no cursor, no network:
// a fake crust records the plugin calls and a fake visibility stands in for the OS window.
import { expect, test } from "bun:test";
import { createNotifier, mount } from "./notify-ui.js";

function harness({ visibility = "hidden", failPermission = false } = {}) {
  const calls = [];
  const warns = [];
  let state = visibility;
  const crust = {
    async invoke(namespace, command, args) {
      calls.push([namespace, command, args]);
      if (command === "requestPermission" && failPermission) throw new Error("denied");
      return undefined;
    },
  };
  const sessions = [{ id: "s1", title: "One" }];
  const ctx = {
    state: {
      get(key) {
        if (key === "sessions") return sessions;
        if (key === "activeId") return "s1";
        return undefined;
      },
    },
  };
  const notifier = createNotifier({
    crust,
    visibility: () => state,
    warn: (line) => warns.push(line),
  });
  return {
    notifier,
    ctx,
    calls,
    warns,
    notifyCalls: () => calls.filter(([ns, cmd]) => ns === "notification" && cmd === "notify"),
    setVisibility: (value) => (state = value),
  };
}

const running = (seq) => ({ type: "status", turn: "running", seq });
const idle = (seq) => ({ type: "status", turn: "idle", seq });

test("a hidden turn boundary posts exactly one notification with the session title", () => {
  const h = harness();
  h.notifier.onStatus(running(1), h.ctx);
  h.notifier.onStatus(idle(2), h.ctx);
  expect(h.notifyCalls()).toEqual([
    ["notification", "notify", { title: "perch — One", body: "turn finished" }],
  ]);
});

test("a foreground turn boundary posts nothing", () => {
  const h = harness({ visibility: "visible" });
  h.notifier.onStatus(running(1), h.ctx);
  h.notifier.onStatus(idle(2), h.ctx);
  expect(h.notifyCalls()).toEqual([]);
});

test("two hidden boundaries post twice, and repeated idle events at one boundary do not", () => {
  const h = harness();
  h.notifier.onStatus(running(1), h.ctx);
  h.notifier.onStatus(idle(2), h.ctx);
  h.notifier.onStatus(idle(3), h.ctx); // same boundary, another event — silent
  expect(h.notifyCalls()).toHaveLength(1);
  h.notifier.onStatus(running(4), h.ctx);
  h.notifier.onStatus(idle(5), h.ctx);
  expect(h.notifyCalls()).toHaveLength(2);
});

test("an idle event without a preceding running turn posts nothing", () => {
  const h = harness();
  h.notifier.onStatus(idle(2), h.ctx);
  expect(h.notifyCalls()).toEqual([]);
});

test("switching sessions disarms a pending turn so a later idle cannot notify", () => {
  const h = harness();
  h.notifier.onStatus(running(1), h.ctx);
  h.notifier.disarm();
  h.notifier.onStatus(idle(2), h.ctx);
  expect(h.notifyCalls()).toEqual([]);
});

test("mount hooks status events through the state fold; reset-style changes never notify", () => {
  const h = harness();
  const applied = [];
  h.ctx.state.applyEvents = (events) => applied.push(...events);
  mount(h.ctx, {
    crust: {
      invoke: async (...args) => {
        h.calls.push(args);
      },
    },
    visibility: () => "hidden",
    warn: (line) => h.warns.push(line),
  });
  h.ctx.state.applyEvents([running(1), idle(2)]);
  h.ctx.state.apply([{ type: "note", text: "no boundary" }]);
  expect(applied).toHaveLength(2);
  expect(h.notifyCalls()).toHaveLength(1);
});

test("mount asks permission once; a refusal logs one warning and posts no retry loop", async () => {
  const calls = [];
  const warns = [];
  const crust = {
    async invoke(...args) {
      calls.push(args);
      if (args[1] === "requestPermission") throw new Error("denied");
      return undefined;
    },
  };
  const ctx = {
    state: {
      applyEvents(events) {
        void events;
      },
      apply() {},
      get() {
        return undefined;
      },
    },
  };
  mount(ctx, { crust, visibility: () => "hidden", warn: (line) => warns.push(line) });
  await Bun.sleep(0);
  expect(calls.filter(([, cmd]) => cmd === "requestPermission")).toHaveLength(1);
  expect(warns).toHaveLength(1);
  expect(warns[0]).toContain("notification unavailable");
  ctx.state.applyEvents([running(1), idle(2)]);
  expect(calls.filter(([, cmd]) => cmd === "notify")).toHaveLength(1);
});
