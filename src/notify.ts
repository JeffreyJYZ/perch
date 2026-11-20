/**
 * Notification permission and one post helper.
 *
 * crust 0.2.6's `notification.requestPermission` has no synchronous state probe for the post-shaped
 * darwin adapter: authorization is asked by the first `notify` itself. That is reported as one
 * `warn` line, not a dialog loop, and a refusal is remembered so later posts no-op. `delivered` is
 * the OS's own word — status 0 only — so it is the grant signal here, never an assumed "granted".
 */

import { createNotificationPlugin } from "crust/plugin";

export type NotifyState = "unknown" | "granted" | "denied";

/** The same lazy package loader `main.ts` uses for keychain and dialog adapters. */
export type NativeLoader = <T>(file: string) => Promise<T | undefined>;

export interface NotifyCommands {
  requestPermission(): unknown | Promise<unknown>;
  notify(options: { title: string; body?: string }): unknown | Promise<unknown>;
}

export interface Notifier {
  ensurePermission(): Promise<void>;
  notify(title: string, body?: string): Promise<boolean>;
  state(): NotifyState;
}

type NotificationAdapter = NonNullable<
  Parameters<typeof createNotificationPlugin>[0]
>;

/** crust's darwin adapter posts through the real notification center, or reports why it cannot. */
export async function installNotifications(
  native: NativeLoader,
  note: (line: string) => void,
): Promise<Notifier | undefined> {
  if (process.platform !== "darwin") return undefined;
  const source = await native<{
    darwinNotificationAdapter: () => NotificationAdapter;
  }>("platform/darwin/notifications.ts");
  if (!source) return undefined;
  const plugin = createNotificationPlugin(source.darwinNotificationAdapter());
  const notifier = createNotifier(plugin.commands, note);
  await notifier.ensurePermission();
  return notifier;
}

/** One refusal line per process, however many posts are refused. */
export function createNotifier(
  commands: NotifyCommands,
  warn: (line: string) => void,
): Notifier {
  let permission: NotifyState = "unknown";
  let checked = false;
  let warned = false;
  const note = (line: string): void => {
    if (warned) return;
    warned = true;
    warn(`notification: ${line}`);
  };
  return {
    async ensurePermission() {
      if (checked) return;
      checked = true;
      let answer: unknown;
      try {
        answer = await commands.requestPermission();
      } catch (error) {
        note(`requestPermission threw: ${String(error)}`);
        return;
      }
      if (answer === "granted") permission = "granted";
      else if (answer === "denied") {
        permission = "denied";
        note("permission denied");
      }
      // "unknown" and crust's notImplemented answer are not refusals: the darwin adapter asks
      // authorization inside the first post, so there is no state to report here yet.
    },
    async notify(title, body) {
      if (
        permission === "denied" ||
        typeof title !== "string" ||
        title.length === 0
      )
        return false;
      let answer: unknown;
      try {
        answer = await commands.notify({ title, body });
      } catch (error) {
        note(`notify threw: ${String(error)}`);
        return false;
      }
      if (answer && typeof answer === "object" && "delivered" in answer) {
        if ((answer as { delivered: unknown }).delivered === true) {
          permission = "granted";
          return true;
        }
        const reason =
          "reason" in answer
            ? String((answer as { reason: unknown }).reason)
            : "no reason";
        if (/authoriz|denied|not allowed|pending/i.test(reason)) {
          permission = "denied";
          note(`not delivered: ${reason}`);
        }
      }
      return false;
    },
    state() {
      return permission;
    },
  };
}
