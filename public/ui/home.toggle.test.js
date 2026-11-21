// Home toggle at the real page seam: no app launch, no cursor, no network.
import { expect, test } from "bun:test";
import { harness } from "./app.harness.js";
import { find, make } from "./test-dom.js";

globalThis.__PERCH_NO_BOOT__ = true;
const { boot, controls, sessionHistory } = await import("./app.js");
globalThis.__PERCH_NO_BOOT__ = false;

const sessions = [
  { id: "a", title: "Alpha", worktree: "/w/alpha" },
  { id: "b", title: "Beta", worktree: "/w/beta" },
];

async function seated({ withHome = false } = {}) {
  const h = harness({ sessions });
  let homeHost = null;
  if (withHome) {
    homeHost = make("div");
    const get = h.document.getElementById;
    h.document.getElementById = (id) => (id === "home-host" ? homeHost : get(id));
  }
  const original = globalThis.window.crust.invoke;
  const opened = [];
  globalThis.window.crust.invoke = async (name, args, options) => {
    if (name === "session.open") {
      opened.push(args?.id);
      return { items: [], queue: [] };
    }
    if (name === "poll") return { cursor: 0, events: [] };
    return original(name, args, options);
  };
  sessionHistory.clear();
  await boot();
  await Bun.sleep(0);
  return { h, opened, homeHost };
}

test("toggling home clears the active session and stops the poll", async () => {
  const { h, opened, homeHost } = await seated({ withHome: true });
  try {
    const stops = [];
    const realStop = controls.poll.stop;
    controls.poll.stop = () => {
      stops.push("stop");
      realStop();
    };
    expect(controls.home.isHome()).toBe(false);
    controls.home.toggle();
    expect(stops, "toggling home stops the poll for that session").toHaveLength(1);
    expect(controls.home.isHome()).toBe(true);
    expect(find(homeHost, "home"), "the home surface is drawn").not.toBeNull();
    expect(homeHost.hidden).toBe(false);
    expect(opened, "deselection opens nothing").toEqual(["a"]);
  } finally {
    controls.poll.stop();
    h.restore();
  }
});

test("a second press reopens the remembered session through the same open path", async () => {
  const { h, opened } = await seated();
  try {
    const starts = [];
    const realStart = controls.poll.start;
    controls.poll.start = (...args) => {
      starts.push(args[0]);
      realStart(...args);
    };
    controls.home.toggle();
    controls.home.toggle();
    await Bun.sleep(0);
    expect(opened, "both opens go through session.open").toEqual(["a", "a"]);
    expect(starts.at(-1), "the reopened session's poll restarts").toBe("a");
    expect(controls.home.isHome()).toBe(false);
  } finally {
    controls.poll.stop();
    h.restore();
  }
});

test("a second press with no remembered session does nothing", async () => {
  const { h, opened } = await seated();
  try {
    controls.home.toggle();
    sessionHistory.clear();
    controls.home.toggle();
    await Bun.sleep(0);
    expect(opened).toEqual(["a"]);
    expect(controls.home.isHome()).toBe(true);
  } finally {
    controls.poll.stop();
    h.restore();
  }
});
