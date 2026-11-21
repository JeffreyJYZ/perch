/**
 * Bootstrap. The platform's keychain and folder panel are the only native halves the backend needs;
 * both come from crust's own adapters, loaded from its package so no frontend code sees them.
 */
import { app } from "crust";
import { createDialogPlugin, createKeychainPlugin } from "crust/plugin";
import config from "./crust.config.ts";
import { adoptLaunchLink } from "./src/deeplink.ts";
import { errorLine, log } from "./src/log.ts";
import { installDesktopMenu } from "./src/menu.ts";
import { installNotifications } from "./src/notify.ts";
import { registerCommands } from "./src/rpc.ts";
import { parkCapture, parkPrompt, parkScreen } from "./src/screens.ts";
import { startServer, type ServerHandle } from "./src/server/api.ts";
import { serverEnabled } from "./src/server/config.ts";
import {
  KEYCHAIN_ACCOUNT,
  KEYCHAIN_SERVICE,
  keychain,
  setKeychain,
} from "./src/store/keychain.ts";
import * as sessions from "./src/store/session.ts";
import {
  FONT_MAX,
  FONT_MIN,
  read as readSettings,
  save as saveSettings,
} from "./src/store/settings.ts";

/** `public/ui/theme.js` uses 14 for scale 1; zoom writes the fontSize field the pane edits. */
const DEFAULT_FONT_SIZE = 14;

type SecretResult =
  | { ok: true; found: boolean; secret?: string }
  | { ok: false; message?: string };
type WriteResult = { ok: boolean; message?: string };
type KeyAdapter = NonNullable<Parameters<typeof createKeychainPlugin>[0]>;
type DialogAdapter = NonNullable<Parameters<typeof createDialogPlugin>[0]>;

/** crust exports TS, not a dist subpath; resolve from its package entry instead of a guessed path. */
async function native<T>(file: string): Promise<T | undefined> {
  try {
    const root = new URL("./", import.meta.resolve("crust"));
    return (await import(new URL(file, root).href)) as T;
  } catch (error) {
    console.log(
      `  native    ${file}: ${error instanceof Error ? error.message : String(error)}`,
    );
    return undefined;
  }
}

async function installKeychain(): Promise<void> {
  if (process.platform !== "darwin") return;
  const source = await native<{ darwinKeychainAdapter: () => KeyAdapter }>(
    "platform/darwin/keychain.ts",
  );
  if (!source) return;
  const plugin = createKeychainPlugin(source.darwinKeychainAdapter());
  setKeychain({
    get(service, account) {
      const result = plugin.commands.get({ service, account }) as SecretResult;
      if (result.ok && result.found)
        return { found: true, secret: result.secret };
      return { found: false };
    },
    set(service, account, secret) {
      const result = plugin.commands.set({
        service,
        account,
        secret,
      }) as WriteResult;
      if (!result.ok)
        throw new Error(result.message ?? "keychain.set refused the write");
    },
    delete(service, account) {
      const result = plugin.commands.delete({
        service,
        account,
      }) as WriteResult;
      if (!result.ok)
        throw new Error(result.message ?? "keychain.delete refused");
    },
  });
}

function apiKey(): string {
  try {
    const stored = keychain().get(KEYCHAIN_SERVICE, KEYCHAIN_ACCOUNT);
    if (stored.found && typeof stored.secret === "string") return stored.secret;
  } catch {
    // An unavailable keychain is not a reason to send an empty bearer header.
  }
  return (
    process.env.PERCH_API_KEY ??
    process.env.OPENROUTER_API_KEY ??
    process.env.OPENAI_API_KEY ??
    ""
  );
}

async function pickWorktree(): Promise<{ path: string | null }> {
  if (process.platform !== "darwin") return { path: null };
  const source = await native<{ darwinDialogAdapter: () => DialogAdapter }>(
    "platform/darwin/dialog.ts",
  );
  if (!source) return { path: null };
  try {
    const panel = createDialogPlugin(source.darwinDialogAdapter());
    const answer = (await panel.commands.openPanel({ directory: true })) as {
      paths?: unknown;
    };
    const first = Array.isArray(answer.paths) ? answer.paths[0] : undefined;
    return typeof first === "string" ? { path: first } : { path: null };
  } catch (error) {
    console.log(
      `  picker    ${error instanceof Error ? error.message : String(error)}`,
    );
    return { path: null };
  }
}

/** Zoom persists through settings.fontSize; reset clears the field back to scale 1. */
function registerZoomCommands(): void {
  let clampedAt = 0;
  app.command("zoom", (args) => {
    const current = readSettings().fontSize ?? DEFAULT_FONT_SIZE;
    const reset = args.reset === true;
    const delta = args.delta === -1 ? -1 : args.delta === 1 ? 1 : 0;
    const drawn = Math.min(FONT_MAX, Math.max(FONT_MIN, current + delta));
    // One sentence per boundary, not one per extra keypress at the boundary.
    if (!reset && delta !== 0 && drawn === current && clampedAt !== drawn &&
        (drawn === FONT_MIN || drawn === FONT_MAX)) {
      clampedAt = drawn;
      log.warn(`Font size stops at ${FONT_MIN}–${FONT_MAX}; zoom is at ${drawn}.`);
    }
    const fontSize = reset ? "" : drawn;
    const view = saveSettings({ fontSize });
    log.info("zoom", { fontSize: view.fontSize ?? null, reset });
    return view;
  });
}

log.info("boot start");
try {
  await installKeychain();
  const rpc = registerCommands({ apiKey, pick: pickWorktree });
  registerZoomCommands();
  app.command("quit", () => {
    log.info("quit from menu");
    app.quit();
    return true;
  });
  log.info("commands registered", { count: rpc.count });
  let server: ServerHandle | undefined;
  app.on("ready", () => {
    console.log("  ready     perch-crust backend listening");
    log.info("ready");
    parkScreen(process.env.PERCH_SCREEN, process.cwd());
    parkCapture(process.env.PERCH_CAPTURE, undefined, Number(process.env.PERCH_CAPTURE_MS ?? 1500));
    parkPrompt(process.env.PERCH_PROMPT);
    if (process.env.PERCH_CAPTURE) log.info("capture parked", { path: process.env.PERCH_CAPTURE });
    const adopted = adoptLaunchLink();
    if (adopted) log.info("deep link adopted", { kind: adopted.kind });
    const warn = (line: string) => log.warn(line);
    const failed = (error: unknown) =>
      log.warn("desktop furniture failed", {
        message: error instanceof Error ? error.message : String(error),
      });
    void installDesktopMenu(app, native, config.app.name, warn)
      .then((installed) => {
        if (installed) log.info("menu installed");
      })
      .catch(failed);
    void installNotifications(native, warn)
      .then((notifier) => {
        if (notifier)
          log.info("notification permission checked", {
            state: notifier.state(),
          });
      })
      .catch(failed);
    if (!serverEnabled()) return;
    server = startServer({
      dispatch: rpc.dispatch,
      list: () => sessions.list(),
      note: (line) => console.log(`  server    ${line}`),
    });
    if (server)
      console.log(`  server    listening on 127.0.0.1:${server.port}`);
  });
  app.on("window-all-closed", () => {
    console.log("  window    closed; quitting");
  });
  app.on("before-quit", () => {
    server?.stop();
    server = undefined;
  });
  await app.run();
} catch (error) {
  errorLine("boot", error);
  throw error;
}
