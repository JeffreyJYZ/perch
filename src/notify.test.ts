/** Permission is a state machine over the plugin's own answers, with no OS in the test. */
import { expect, mock, test } from "bun:test";
import { createNotifier, type NotifyCommands } from "./notify.ts";

function commands(overrides: Partial<NotifyCommands> = {}): NotifyCommands & {
  post: ReturnType<typeof mock>;
} {
  const post = mock(async () => ({
    delivered: true,
    reason: "NSUserNotificationCenter",
  }));
  return {
    post,
    requestPermission: async () => "unknown",
    notify: post,
    ...overrides,
  };
}

test("a denied permission logs once and every later notify no-ops", async () => {
  const warn = mock((_line: string) => {});
  const cmds = commands({ requestPermission: async () => "denied" });
  const notifier = createNotifier(cmds, warn);
  await notifier.ensurePermission();
  expect(await notifier.notify("Turn done")).toBe(false);
  expect(await notifier.notify("Turn done again")).toBe(false);
  expect(cmds.post).not.toHaveBeenCalled();
  expect(warn).toHaveBeenCalledTimes(1);
  expect(warn.mock.calls[0]?.[0]).toContain("permission denied");
});

test("a missing state probe is one warn line, and an authorization refusal stops posts", async () => {
  const warn = mock((_line: string) => {});
  const post = mock(async () => ({
    delivered: false,
    reason: "UNUserNotificationCenter: authorization pending",
  }));
  const notifier = createNotifier(
    commands({
      requestPermission: async () => ({
        ok: false,
        code: "not-implemented",
        requires: "UNUserNotificationCenter",
      }),
      notify: post,
    }),
    warn,
  );
  await notifier.ensurePermission();
  expect(await notifier.notify("Turn done")).toBe(false);
  expect(await notifier.notify("Turn done")).toBe(false);
  expect(post).toHaveBeenCalledTimes(1);
  expect(warn).toHaveBeenCalledTimes(1);
  expect(warn.mock.calls[0]?.[0]).toContain("authorization pending");
  expect(notifier.state()).toBe("denied");
});

test("an OS-delivered post grants state and a second post goes through", async () => {
  const warn = mock((_line: string) => {});
  const cmds = commands();
  const notifier = createNotifier(cmds, warn);
  await notifier.ensurePermission();
  expect(await notifier.notify("Turn done", "title")).toBe(true);
  expect(notifier.state()).toBe("granted");
  expect(await notifier.notify("Turn done")).toBe(true);
  expect(cmds.post).toHaveBeenCalledTimes(2);
  expect(warn).not.toHaveBeenCalled();
});
