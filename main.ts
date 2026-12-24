/**
 * Bootstrap. The platform's keychain and folder panel are the only native halves the backend needs;
 * both come from crust's own adapters, loaded from its package so no frontend code sees them.
 */
import { app } from "crust";
import { createKeychainPlugin } from "crust/plugin";
import config from "./crust.config.ts";
import { native, resolvePick, type NativeDialog, type PickResult } from "./src/dialog-pick.ts";
import { adoptLaunchLink } from "./src/deeplink.ts";
import { errorLine, log } from "./src/log.ts";
import { installDesktopMenu } from "./src/menu.ts";
import { installNotifications } from "./src/notify.ts";
import { registerCommands } from "./src/rpc.ts";
import { parkSeedSession, parkSeedModels } from "./src/seed.ts";
import { parkSeedReview } from "./src/seed-review.ts";
import { parkSeedSnippets } from "./src/seed-snippets.ts";
import { parkSeedNotes } from "./src/seed-notes.ts";
import { parkSeedSettings } from "./src/seed-settings.ts";
import { parkSeedSkills } from "./src/seed-skills.ts";
import { builtBundleMarker, parkDevSeams } from "./src/screens.ts";
import { installAppThemeBoot } from "./src/theme-boot-install.ts";
import { startServer, type ServerHandle } from "./src/server/api.ts";
import { serverEnabled } from "./src/server/config.ts";
import { WINDOW_DEFAULT, WINDOW_MIN } from "./src/window-size.ts";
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

/** Loaded once at boot, so its startup line lands with the other native modules. */
let dialogSource: NativeDialog | undefined;

async function pickWorktree(): Promise<PickResult> {
  const env = {
    value: process.env.PERCH_PICK_DIR,
    bundleMarker: builtBundleMarker(),
  };
  if (process.platform !== "darwin")
    return resolvePick(
      () => {
        throw new Error("folder picker needs macOS");
      },
      env,
    );
  return resolvePick(async (options) => {
    if (!dialogSource) throw new Error("dialog adapter unavailable; see its native load line");
    return await dialogSource.darwinDialogAdapter().pickOpen(options);
  }, env);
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
log.info("window options", {
  width: WINDOW_DEFAULT.width,
  height: WINDOW_DEFAULT.height,
  minWidth: WINDOW_MIN.width,
  minHeight: WINDOW_MIN.height,
});
try {
  parkSeedSession();
  parkSeedReview();
  parkSeedModels();
  parkSeedSnippets();
  parkSeedNotes();
  parkSeedSettings();
  parkSeedSkills();
  installAppThemeBoot();
  await installKeychain();
  if (process.platform === "darwin")
    dialogSource = await native<NativeDialog>("platform/darwin/dialog.ts");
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
    parkDevSeams();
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
