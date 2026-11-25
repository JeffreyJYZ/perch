// The New session picker. A native <dialog> supplies focus containment, Esc dismissal
// and focus return; the rows are only the backend's own worktree.recent answer. Every
// choice goes through session.new — the command the native folder path uses too.

const basename = (path) => path.split(/[\\/]/).filter(Boolean).pop() ?? path;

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
  const dialog = document.createElement("dialog");
  dialog.className = "project-dialog";
  const heading = document.createElement("h2");
  heading.id = "project-picker-title";
  heading.className = "eyebrow";
  heading.textContent = "New session";
  dialog.setAttribute("aria-labelledby", heading.id);

  const list = document.createElement("div");
  list.className = "project-list";
  list.setAttribute("role", "listbox");
  list.setAttribute("aria-label", "Recent projects");

  const folder = document.createElement("button");
  folder.type = "button";
  folder.className = "project-folder";
  folder.textContent = "Choose a project…";
  folder.autofocus = true;

  // Always present and empty until a refusal, so a screen reader announces the
  // text change rather than a region that merely becomes visible.
  const note = document.createElement("div");
  note.className = "project-picker-note";
  note.setAttribute("role", "status");
  note.setAttribute("aria-live", "polite");

  dialog.append(heading, list, folder, note);
  host?.append(dialog);
  if (host) host.hidden = true;

  let entries = [];
  let rows = [];

  // The starred default lives in settings on the same state bus the boot reads.
  // No second store: a row is marked and sorted from that one value.
  function defaultOf() {
    const settings = ctx.state?.get?.("settings");
    return typeof settings?.defaultWorktree === "string" ? settings.defaultWorktree : "";
  }

  async function start(worktree) {
    if (typeof worktree !== "string" || !worktree) return;
    close();
    // Defer to the same command the native folder path uses. Its router wrapper
    // creates the session and opens it; no second session.new implementation here.
    await ctx.command("session.new", { worktree });
  }

  function draw() {
    rows = [];
    const nodes = entries.map((entry, index) => {
      const row = document.createElement("button");
      row.type = "button";
      row.className = "project-row";
      row.id = `project-row-${index}`;
      row.setAttribute("role", "option");
      row.setAttribute("aria-selected", "false");
      const isDefault = entry.worktree === defaultOf();
      row.setAttribute(
        "aria-label",
        `${basename(entry.worktree)} — ${entry.worktree}${isDefault ? " — Default" : ""}`,
      );
      const name = document.createElement("span");
      name.className = "project-name";
      name.textContent = basename(entry.worktree);
      const path = document.createElement("span");
      path.className = "project-path";
      path.textContent = entry.worktree;
      const time = document.createElement("span");
      time.className = "project-time";
      time.textContent = relativeTime(entry.at, now());
      row.append(name, path, time);
      if (isDefault) {
        const marker = document.createElement("span");
        marker.className = "project-default";
        marker.textContent = "Default";
        row.append(marker);
      }
      row.addEventListener("click", () => void start(entry.worktree));
      rows.push(row);
      return row;
    });
    list.replaceChildren(...nodes);
  }

  async function load() {
    const answer = await ctx.invoke("worktree.recent", {}, { quiet: true });
    const raw = Array.isArray(answer?.entries) ? answer.entries : [];
    entries = raw
      .filter((entry) => entry && typeof entry.worktree === "string" && entry.worktree)
      .filter((entry, index, all) => all.findIndex((one) => one.worktree === entry.worktree) === index);
    const defaultWorktree = defaultOf();
    // Array.prototype.sort is stable, so ties keep the backend's newest-first order.
    entries.sort(
      (a, b) =>
        (a.worktree === defaultWorktree ? -1 : 0) - (b.worktree === defaultWorktree ? -1 : 0),
    );
    draw();
  }

  function close() {
    if (dialog.open) dialog.close();
  }

  function open() {
    entries = [];
    note.textContent = "";
    draw();
    if (host) host.hidden = false;
    dialog.showModal();
    void load();
  }

  // Native modals close on Esc; returnValue is cleared so a stale value from a
  // previous open can never be read as a choice.
  dialog.addEventListener("close", () => {
    dialog.returnValue = "";
  });
  let picking = false;
  folder.addEventListener("click", async () => {
    // The native panel takes time to appear. One pick at a time: twelve clicks
    // in two seconds were a real defect, not a rendering delay.
    if (picking) return;
    picking = true;
    folder.disabled = true;
    note.textContent = "";
    try {
      const picked = await ctx.invoke("worktree.pick");
      const reason = typeof picked?.reason === "string" ? picked.reason : "";
      if (reason) {
        note.textContent = `Could not choose a project. ${reason}`;
        return; // stay open: a refusal is not a choice
      }
      if (picked?.path) await start(picked.path);
      // No path, no reason: a cancel. Stay quiet, stay open.
    } finally {
      picking = false;
      folder.disabled = false;
    }
  });

  return {
    open,
    close,
    isOpen: () => Boolean(dialog.open),
    rows: () => rows.slice(),
    dialog,
  };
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
