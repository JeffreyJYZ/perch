// The home chord at both seams: keymap resolution and the document keydown listener.
import { expect, test } from "bun:test";
import { mount } from "./keys.js";
import { DEFAULT_CHORDS, resolve } from "./keymap.js";

const press = (key, mods = {}) => ({
  key,
  shiftKey: false,
  altKey: false,
  metaKey: false,
  ctrlKey: false,
  preventDefault() {},
  ...mods,
});

test("home is bindable with a mod+shift+h default that a rebind replaces", () => {
  expect(DEFAULT_CHORDS.home).toBe("mod+shift+h");
  expect(resolve(press("h", { metaKey: true, shiftKey: true }))).toBe("home");
  expect(resolve(press("h", { metaKey: true }))).toBe(null);
  const saved = { home: "mod+shift+g" };
  expect(resolve(press("h", { metaKey: true, shiftKey: true }), saved)).toBe(null);
  expect(resolve(press("g", { metaKey: true, shiftKey: true }), saved)).toBe("home");
});

test("the keydown listener routes home to the one toggle control", () => {
  const listeners = [];
  const target = {
    addEventListener(type, fn) {
      if (type === "keydown") listeners.push(fn);
    },
    removeEventListener() {},
  };
  let toggles = 0;
  mount(target, {}, { home: { toggle: () => toggles++ } });
  listeners[0](press("h", { metaKey: true, shiftKey: true }));
  expect(toggles).toBe(1);
});
