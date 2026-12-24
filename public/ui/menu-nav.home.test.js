/** The home capture seam routes to the same toggle a person's home chord uses. */
import { expect, mock, test } from "bun:test";
import { createMenuNav } from "./menu-nav.js";

test("home.toggle is one parked action that runs the chord's home handler", () => {
  const toggle = mock(() => {});
  const nav = createMenuNav({ ctx: {}, controls: { home: { toggle } }, openSession() {} });
  expect(nav("home.toggle")).toBe(true);
  expect(toggle).toHaveBeenCalledTimes(1);
  expect(nav("nope")).toBe(false);
});
