// The New session chooser. It uses the same div-based overlay panel as the palette
// and quick-open, so window.capture sees it: no native top layer. Every choice
// still goes through session.new, the command the native folder path uses too.
import { worktreeName } from "./home-groups.js";
import { createOverlay } from "./overlay.js";
import { dialogHead, ensureDialogChrome } from "./dialog-chrome.js";

export function relativeTime(at, now = Date.now()) {
  const seconds = Math.max(0, Math.floor((now - at) / 1000));
  if (seconds < 60) return "just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

export function mount(host, ctx, { now = () => Date.now() } = {}) {
  const doc = host?.ownerDocument ?? globalThis.document;
  ensureDialogChrome(doc);
  const shell = createOverlay(doc, { title: "New session" });
  shell.panel.classList.add("project-panel");
  // The shared head carries the sentence-case title step and the 28px close.
  const chrome = dialogHead(doc, "New session", "project-picker-title", () => close());
  shell.panel.replaceChildren(chrome.head, shell.body, shell.foot);
  shell.head = chrome.head;
  shell.closeButton = chrome.close;
  shell.focusables[0] = chrome.close;
  // The shell's own Escape/backdrop close hides only its root; the pick host
  // would keep painting its veil (and intercepting clicks) after dismissal.
  // Route both through this picker's close(), which hides the host too.
  shell.panel.addEventListener?.("keydown", (event) => {
    if (event.key === "Escape") close();
  });
  shell.backdrop.addEventListener?.("click", () => close());

  const empty = doc.createElement("div");
  empty.className = "p-empty project-empty";
  const emptyCopy = doc.createElement("span");
  emptyCopy.className = "p-empty-copy";
  emptyCopy.textContent = "No projects yet. A project groups the sessions in one directory; open one to start.";
  const emptyHint = doc.createElement("span");
  emptyHint.className = "p-empty-hint";
  emptyHint.textContent = "Recent projects appear here once one is open.";
  empty.append(emptyCopy, emptyHint);

  const list = doc.createElement("div");
  list.className = "project-list";
  list.setAttribute("role", "listbox");
  list.setAttribute("aria-label", "Recent projects");
  const folder = doc.createElement("button");
  folder.type = "button";
  folder.className = "project-folder";
  folder.textContent = "Choose a project…";
  const note = doc.createElement("div");
  note.className = "project-picker-note";
  note.setAttribute("role", "status");
  note.setAttribute("aria-live", "polite");
  shell.body.append(empty, list, folder, note);
  if (host?.append) host.append(shell.root);
  else doc.body?.append?.(shell.root);
  if (host) host.hidden = true;

  let entries = [];
  let rows = [];
  const dialog = shell.panel;
  Object.defineProperty(dialog, "open", { get: () => !shell.root.hidden, configurable: true });
  dialog.close = () => close();

  function defaultOf() {
    const settings = ctx.state?.get?.("settings");
    return typeof settings?.defaultWorktree === "string" ? settings.defaultWorktree : "";
  }

  async function start(worktree) {
    if (typeof worktree !== "string" || !worktree) return;
    close();
    await ctx.command("session.new", { worktree });
  }

  function draw() {
    rows = [];
    const nodes = entries.map((entry, index) => {
      const row = doc.createElement("button");
      row.type = "button";
      row.className = "project-row";
      row.id = `project-row-${index}`;
      row.setAttribute("role", "option");
      row.setAttribute("aria-selected", "false");
      const isDefault = entry.worktree === defaultOf();
      const project = worktreeName(entry.worktree);
      row.setAttribute("aria-label", `${project}${isDefault ? ": Default" : ""}`);
      const name = doc.createElement("span");
      name.className = "project-name";
      name.textContent = project;
      const path = doc.createElement("span");
      path.className = "project-path";
      path.textContent = entry.worktree;
      const time = doc.createElement("span");
      time.className = "project-time";
      time.textContent = relativeTime(entry.at, now());
      row.append(name, path, time);
      if (isDefault) {
        const marker = doc.createElement("span");
        marker.className = "project-default";
        marker.textContent = "Default";
        row.append(marker);
      }
      row.addEventListener("click", () => void start(entry.worktree));
      rows.push(row);
      return row;
    });
    list.replaceChildren(...nodes);
    empty.hidden = rows.length > 0;
    shell.focusables.length = 0;
    shell.focusables.push(shell.closeButton, folder, ...rows);
  }

  async function load() {
    const answer = await ctx.invoke("worktree.recent", {}, { quiet: true });
    const raw = Array.isArray(answer?.entries) ? answer.entries : [];
    entries = raw
      .filter((entry) => entry && typeof entry.worktree === "string" && entry.worktree)
      .filter((entry, index, all) => all.findIndex((one) => one.worktree === entry.worktree) === index);
    const defaultWorktree = defaultOf();
    entries.sort((a, b) => (a.worktree === defaultWorktree ? -1 : 0) - (b.worktree === defaultWorktree ? -1 : 0));
    draw();
  }

  function close() {
    shell.close();
    if (host) host.hidden = true;
  }

  function open() {
    entries = [];
    note.textContent = "";
    draw();
    if (host) host.hidden = false;
    shell.open();
    void load();
  }

  let picking = false;
  folder.addEventListener("click", async () => {
    if (picking) return;
    picking = true;
    folder.disabled = true;
    note.textContent = "";
    try {
      const picked = await ctx.invoke("worktree.pick");
      const reason = typeof picked?.reason === "string" ? picked.reason : "";
      if (reason) {
        note.textContent = `Could not choose a project. ${reason}`;
        return;
      }
      if (picked?.path) await start(picked.path);
    } finally {
      picking = false;
      folder.disabled = false;
    }
  });

  return { open, close, isOpen: () => !shell.root.hidden, rows: () => rows.slice(), dialog, keydown: shell.keydown, focusables: shell.focusables };
}

/** Router extension: a plain New session opens the picker; a worktree still creates. */
export function wrapPickerRouter(router, picker) {
  if (!picker) return router;
  return (name, payload = {}) => {
    if (name === "session.new" && !payload?.worktree) {
      void picker.open();
      return;
    }
    return router(name, payload);
  };
}
