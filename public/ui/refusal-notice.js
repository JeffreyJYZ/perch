// A refusal is a designed notice, not a raw bridge sentence in a bordered row.
// The raw string stays in the page log; only the human title, reason and one
// fixing action reach the screen.
import { SETUP_ACTION, createSetupNotice } from "./setup-notice.js";

const TITLES = {
  "model.list": "No models available",
  "about.get": "Couldn't read app details",
  "worktree.recent": "Couldn't list recent folders",
  "session.stats": "Couldn't read session stats",
};

export function refusalFor(raw) {
  const text = String(raw ?? "");
  const match = /^([a-z][\w.]*)\s+refused:\s*([\s\S]+)$/i.exec(text);
  const command = match?.[1] ?? "";
  const reason = (match?.[2] ?? text).trim();
  const noKey = /key is not set|no api key stored/i.test(reason);
  return {
    title: noKey ? "No API key" : TITLES[command] ?? "Couldn't finish that request",
    reason,
    action: SETUP_ACTION,
    command: "settings.open",
    // The refused command is the condition; the action is the way out. A later
    // success on either clears the dock.
    source: command,
    raw: text,
  };
}

export function renderRefusal(host, notice, ctx) {
  if (!host) return null;
  if (!notice) {
    host.replaceChildren?.();
    host.hidden = true;
    return null;
  }
  host.hidden = false;
  const view = createSetupNotice(notice, { onAction: () => ctx?.command?.(notice.command) });
  view.box.classList.add("notice-refusal");
  host.replaceChildren(view.box);
  return view.box;
}

export function mountRefusal(host, ctx) {
  ctx?.subscribe?.((keys) => {
    if (!keys || keys.length === 0 || keys.some((key) => key === "notice")) {
      renderRefusal(host, ctx.state?.get?.("notice"), ctx);
    }
  });
  return renderRefusal(host, ctx.state?.get?.("notice"), ctx);
}
