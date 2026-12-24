// The four tab chords and the digit grammar, at the existing keymap seam. No DOM, no network.
import { expect, test } from "bun:test";
import { BINDABLE, DEFAULT_CHORDS, format, parse, resolve, resolveTable } from "./keymap.js";

const ev = (key, mods = {}) => ({
  key,
  shiftKey: false,
  altKey: false,
  metaKey: false,
  ctrlKey: false,
  ...mods,
});
const cmd = (key, mods = {}) => ev(key, { metaKey: true, ...mods });

test("mod+t, mod+w and mod+shift+t reach new, close and reopen", () => {
  expect(DEFAULT_CHORDS.newSession).toBe("mod+t");
  expect(resolve(cmd("t"))).toBe("newSession");
  expect(resolve(cmd("w"))).toBe("closeTab");
  expect(resolve(cmd("t", { shiftKey: true }))).toBe("reopenTab");
  expect(resolve(cmd("w", { ctrlKey: true }))).toBe("closeTab"); // ctrl is mod on Windows/Linux
});

test("mod+1 through mod+9 are bindable index chords", () => {
  for (let index = 1; index <= 9; index++) {
    const action = `activateTab${index}`;
    expect(BINDABLE).toContain(action);
    expect(DEFAULT_CHORDS[action]).toBe(`mod+${index}`);
    expect(resolve(cmd(String(index)))).toBe(action);
    expect(format(parse(`mod+${index}`))).toBe(`mod+${index}`);
  }
});

test("a tab chord can be rebound and its old press goes dead", () => {
  const saved = { closeTab: "mod+q" };
  expect(resolve(cmd("q"), saved)).toBe("closeTab");
  expect(resolve(cmd("w"), saved)).toBe(null);
  expect(resolveTable(saved).accepted.closeTab).toBe("mod+q");
});

test("no tab chord shadows an existing binding", () => {
  const held = new Set(Object.values(DEFAULT_CHORDS));
  expect(held.size).toBe(Object.keys(DEFAULT_CHORDS).length);
  expect(resolve(cmd(","))).toBe("settings");
  expect(resolve(cmd("]"))).toBe("nextSession");
  expect(resolve(cmd("b"))).toBe("toggleSidebar");
});

test("the config grants the page the notification capability it needs", async () => {
  const module = await import("../../crust.config.ts");
  const config = module.default ?? module.config;
  const notification = config.security.capabilities.find((capability) => capability.name === "notification");
  expect(notification).toBeDefined();
  expect(notification.actions).toContain("notification:notify");
  expect(notification.actions).not.toContain("notification:requestPermission");
  const granted = config.security.grants.main;
  expect(granted).toContain("notification");
});
