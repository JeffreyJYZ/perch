// Project grouping for the session rail. One worktree keeps today's flat list;
// two or more fold under native <details>/<summary> with a count per group.
// The filter runs first, so it crosses groups and a group with no match vanishes.
// Saved names and accent dots come from projects.list; the rail owns no copy.

import { noMatch, visible } from "./sidebar-search.js";
import { beginRename } from "./project-rename.js";

const COLORS = ["blue", "green", "amber"];
let saved = {};
let invokeFn = null;
let loaded = null;
let lastDraw = null;

/** Tests inject a fake invoke; the page falls back to the bridge the app already injects. */
export function setProjectsInvoke(fn) {
  invokeFn = typeof fn === "function" ? fn : null;
}

export function setProjects(map) {
  saved = normalize(map);
}

/** Test isolation: a later file must not inherit one file's saved names or invoke. */
export function resetProjects() {
  saved = {};
  invokeFn = null;
  loaded = null;
  lastDraw = null;
}

function normalize(map) {
  const out = {};
  for (const [worktree, value] of Object.entries(map && typeof map === "object" ? map : {})) {
    const raw = value && typeof value === "object" ? value : {};
    const entry = {};
    if (typeof raw.name === "string" && raw.name.trim()) entry.name = raw.name.trim();
    if (COLORS.includes(raw.color)) entry.color = raw.color;
    if (Object.keys(entry).length) out[worktree] = entry;
  }
  return out;
}

function call(name, args) {
  const crust = globalThis.window?.crust;
  const invoke = invokeFn ?? (crust && typeof crust.invoke === "function" ? crust.invoke.bind(crust) : null);
  return invoke ? invoke(name, args) : Promise.resolve(undefined);
}

function redraw() {
  if (lastDraw) drawGroups(...lastDraw);
}

async function saveProject(worktree, name) {
  const answer = await call("projects.save", { worktree, name });
  saved = normalize(answer?.projects);
}

/** One read per page. A refusal leaves the folder basenames in place. */
export function loadProjects() {
  if (!loaded) {
    loaded = call("projects.list", {})
      .then((answer) => {
        saved = normalize(answer?.projects);
        redraw();
      })
      .catch(() => {});
  }
  return loaded;
}

function worktreeOf(session) {
  return typeof session.worktree === "string" ? session.worktree : "";
}

export function folderName(worktree) {
  if (!worktree) return "Other";
  const parts = worktree.replace(/[\\/]+$/, "").split(/[\\/]/);
  return parts[parts.length - 1] || "Other";
}

function recency(session) {
  const value = Number(session.updatedAt ?? session.createdAt);
  return Number.isFinite(value) ? value : 0;
}

function collect(sessions) {
  const groups = [];
  const byKey = new Map();
  for (const session of sessions) {
    const key = worktreeOf(session);
    let group = byKey.get(key);
    if (!group) {
      group = { key, rows: [], recent: 0, order: groups.length };
      byKey.set(key, group);
      groups.push(group);
    }
    group.rows.push(session);
    group.recent = Math.max(group.recent, recency(session));
  }
  // session.list is newest-first, but sort explicitly so a group leads by its
  // most recent session even when a caller hands us a different order.
  groups.sort((a, b) => b.recent - a.recent || a.order - b.order);
  return groups;
}

export function drawGroups(list, input, sessions, active, row, openState) {
  lastDraw = [list, input, sessions, active, row, openState];
  void loadProjects();
  list.replaceChildren();
  const { typed, query, rows } = visible(input, sessions);
  if (!rows.length) {
    if (query) list.append(noMatch(typed));
    return;
  }

  // Flat or grouped belongs to the whole list, not the filtered slice: typing
  // must not make the headers jump in and out.
  if (new Set(sessions.map(worktreeOf)).size < 2) {
    for (const s of rows) list.append(row(s, s.id === active));
    return;
  }

  for (const group of collect(rows)) {
    const item = document.createElement("li");
    item.className = "session-group";

    const details = document.createElement("details");
    details.className = "worktree-group";
    const remembered = openState?.get(group.key);
    details.open = remembered === undefined ? true : remembered;
    details.addEventListener("toggle", () => {
      openState?.set(group.key, details.open);
    });

    const summary = document.createElement("summary");
    summary.className = "worktree-summary";
    const entry = saved[group.key] ?? {};
    const label = entry.name || folderName(group.key);
    const name = document.createElement("span");
    name.className = "worktree-name";
    name.textContent = label.toUpperCase();
    name.setAttribute("title", label);
    const count = document.createElement("span");
    count.className = "worktree-count";
    count.textContent = String(group.rows.length);
    count.setAttribute("aria-label", `${group.rows.length} session${group.rows.length === 1 ? "" : "s"}`);
    const rename = document.createElement("button");
    rename.type = "button";
    rename.className = "project-rename";
    rename.textContent = "Rename project";
    rename.setAttribute("aria-label", `Rename project ${label}`);
    const edit = () => beginRename(summary, group.key, name, label, saveProject, redraw);
    rename.addEventListener("click", (ev) => {
      ev.stopPropagation();
      edit();
    });
    summary.addEventListener("contextmenu", (ev) => {
      ev.preventDefault();
      edit();
    });
    summary.append(name);
    if (COLORS.includes(entry.color)) {
      const dot = document.createElement("span");
      dot.className = "project-dot";
      dot.setAttribute("data-color", entry.color);
      dot.setAttribute("aria-hidden", "true");
      summary.append(dot);
    }
    summary.append(count, rename);

    const rowsList = document.createElement("ul");
    rowsList.className = "worktree-rows";
    for (const s of group.rows) rowsList.append(row(s, s.id === active));

    details.append(summary, rowsList);
    item.append(details);
    list.append(item);
  }
}
