/**
 * The commands the page may call, all through `invoke("app", "<name>", args)`.
 *
 * This list is the contract's single source of truth: `rpc.ts` registers a handler for
 * every name here, and the durable test loops over it so a name added without a
 * handler fails immediately.
 *
 * - `session.list` → `SessionMeta[]`
 * - `session.new {worktree}` → `SessionMeta`
 * - `session.open {id}` → `{ meta: SessionMeta; items: Item[] }`
 * - `session.rename {id,title}` / `session.delete {id}` → `true`
 * - `session.export {id,format}` → `{ ok, path }` — markdown or json beside the log
 * - `session.import {path}` → `{ ok, id }` — reads a json export into a fresh session; never overwrites
 * - `session.stats {id}` → turns, tool calls, failures and tokens
 * - `session.context {id}` → `{ ok, system: string[], messages: [{role,text}] }` — the last request
 *   the loop actually sent, captured in memory only; role and text alone are kept, never the wire,
 *   a key or a header. An unknown or never-run session answers `{ ok: true, system: [], messages: [] }`
 * - `session.move {id,worktree}` → the updated `SessionMeta`
 * - `session.peek {id}` → `{ ok, title, worktree, updatedAt, last }` — read-only hover preview;
 *   `last` is the newest assistant item's text, trimmed to 160 characters (empty when none)
 * - `session.fork {id,seq}` → `{ ok, id }` — a new session holding events up to that message
 * - `prompt {id,text,attachments?,delivery?}` → `{ok,queued,position?}` — attachments are
 *   `{name,mediaType,bytes}`; `delivery` defaults to `"steer"`, and a prompt for a running session
 *   is queued and answered with its one-based position, never refused. `@session:<id>` tokens in
 *   `text` resolve against the live session list into a reference line on the turn's requests;
 *   the transcript keeps the text exactly as typed and unknown ids are skipped
 * - `queue {id,op,at?,from?,to?,text?,delivery?}` → `{ok,items:[{text}]}` — `op` is `"list"`,
 *   `"remove"`, `"move"`, `"steer"` or `"restore"`. `remove`/`steer` need `at`; `move` needs `from`
 *   and `to`; `restore` needs `text` and takes `at` plus an optional `delivery` (`"steer"` by default).
 *   Every change answers with the redrawn queue. `move` refuses `queue.move needs two in-range
 *   indexes`; `steer` on an empty queue refuses `queue.steer needs a queued prompt`; `restore` with
 *   a missing or empty `text` refuses `queue.restore needs the prompt text`. `restore` inserts the
 *   removed prompt back at `at`, clamped to the list, so undo is backend state and not a client copy.
 *   A steered entry moves to the front marked `steer`, so the next turn boundary takes it first
 * - `cancel {id}` → `true`
 * - `poll {id,cursor}` → `Poll`
 * - `question.answer {id,answer}` → `true` — resolves the one pending question with that id; an
 *   unknown id refuses `question.answer needs a pending question`
 * - `permission.answer {id,request,decision}` → `true`
 * - `settings.get` → `Settings`
 * - `about.get` → `{ name, version, id, crustVersion, model, dataDir, logPath }` — identity from
 *   `app.info()`, the model from one settings read; no identity string lives in the page
 * - `config.reload` → `{ ok, servers }` — runs the settings-save reconcile path once, re-reads the
 *   settings file and answers the server count; never restarts, never opens a window
 * - `mcp.retry {name}` → `{ ok, servers }` — reconciles the configured servers once and answers the
 *   count; an unknown name refuses `mcp.retry needs a configured server` before any reconcile
 * - `ui.state` → `{ fontSize, theme, pending }` — the settings tick and the menu mailbox in one answer
 * - `settings.save {baseUrl,model,theme,apiKey?,keybinds?,variant?}` → `Settings`
 * - `mode.cycle` → `Settings` — flips the one stored mode between build and plan through the
 *   settings-save path the composer uses, then answers the saved view. It never cancels a turn:
 *   a call already in flight keeps the mode its round started with, and the next round reads the
 *   new one. The Plan refusal a tool call draws is the loop's tool result, not a page note
 * - `model.list` → `ModelInfo[]`
 * - `worktree.pick` → `{ path: string | null }` — the native folder picker
 * - `worktree.recent` → `{ ok, entries: [{ worktree, title, at }] }` — one entry per unique
 *   worktree from `sessions.list()`, newest session first, capped at 8; `at` is `updatedAt`
 * - `worktree.branch {id}` → `{ ok, branch, branches }` — short local branch names, current first,
 *   remainder sorted; refusals are one sentence and name the missing id or worktree
 * - `worktree.checkout {id,branch}` → `{ ok, branch }` — refuses a running turn, a name that is not
 *   a branch here, or uncommitted changes before it runs `git checkout`
 * - `worktree.remove {id}` → `{ ok, worktree }` — `id` is the worktree path; refuses an unknown path,
 *   a worktree any session still uses, or uncommitted changes. Runs `git worktree remove <path>`
 *   with no `--force`; refusals are one sentence and name the guard that fired
 * - `file.list {id,path?,showHidden?}` → `{ path, entries: [{ name, kind, size }] }` or `{ ok: false, reason }`
 * - `file.read {id,path}` → `{ path, text, bytes, truncated }` or `{ ok: false, reason }`
 * - `files.search {id,query,limit?}` → `{ ok, paths }` — ignore-aware walk of the session's
 *   worktree, case-insensitive substring on the relative path, capped at 20; refuses a missing
 *   session with `{ ok: false, reason }`
 * - `diff {id,path?}` → `{ ok, files: [{ path, diff }], truncated? }` or `{ ok: false, reason }`
 * - `compact {id}` → `{ ok: true, text }` — folds the oldest exchanges once
 * - `undo {id}` → `{ ok: true, restored, removed, note }` or `{ ok: false, reason }`
 * - `redo {id}` → `{ ok: true, restored, removed, note }` or `{ ok: false, reason }`
 * - `jobs {op, id?, maxChars?}` → `{ ok, jobs }`, `{ ok, output }` or `{ ok, killedPid }`
 * - `schedule {op, id?, when?, prompt?, session?}` → `{ ok, entries }`, `{ ok, id }` or `{ ok: false, reason }`
 * - `unread.list` → `{ [id]: count }` — events after the seen cursor, per session
 * - `unread.seen {id}` → the cursor now marked seen
 * - `session.goal {id,op:"set"|"get"|"clear"|"pause"|"resume",text?}` → `{ ok, goal, paused }` —
 *   goal in the session's meta file as `{ text, paused }`; an old string goal reads unpaused.
 *   `set` trims `text` and clears paused, `clear` removes the key, `get` reads both back,
 *   `pause`/`resume` flip the flag; a paused goal adds no system line to a turn
 * - `ask {id,text}` → `{ ok, text }` — one side completion with no history; the answer is a page
 *   note only, never a session item, so the next turn's request body carries none of it
 * - `todo.list {id}` → `{ ok, items }` — the model's todo map for the session's worktree; the
 *   page reads this one list and never keeps a copy of its own
 * - `server.status` → `{ ok, enabled, url?, tokenPath? }` — enabled when server.json exists;
 *   the bearer token is never part of this answer
 * - `server.token` → `{ ok, token }` — reads the 0600 token file; refuses `the server is not
 *   running` when absent. Call it only when Reveal is pressed.
 * - `projects.list` → `{ ok, projects: { [worktree]: { name?, color? } } }` — the saved rail names
 *   and dot tokens; a missing or corrupt file reads as an empty map
 * - `projects.save {worktree,name?,color?}` → `{ ok, projects }` — the worktree must be one the
 *   session list knows, else `projects.save needs a known worktree`; an empty name clears the saved
 *   name back to the folder basename, and a colour is one of blue, green or amber
 * - `skills.list {worktree?}` → `{ ok, skills: [{ name, description, root }] }` — names sorted;
 *   `worktree` defaults to the app's own cwd when absent or not a string; a discovery failure
 *   refuses `skills.list needs a readable worktree`
 * - `commands.search {query}` → `{ ok, commands: [{ name, description? }] }` — case-insensitive
 *   substring of these protocol names, sorted, capped at 20; an empty query returns the first 20
 *   in declaration order; `description` is verbatim from this block where a name has one
 * - `review.comments {id,path,op:"list"|"add"|"remove",text?,at?}` → `{ ok, comments: [{ text, at }] }` —
 *   one JSON file per session under `<dataDir>/review/<session>.json`, keyed by path; an empty
 *   comment refuses `review.comments needs text`, an unknown session refuses `review.comments needs
 *   a known session`, and a corrupt file reads as no comments
 * - `git.status {id}` → `{ ok, repo }` — read-only check of whether the session worktree has a .git
 * - `git.init {id}` → `{ ok, path }` — runs `git init` in that worktree only when it has no .git;
 *   an existing repository refuses `git.init needs a folder without a repository` before any spawn
 * - `snippets.list` → `{ ok, snippets: [{ name, text, at }] }` — saved prompt snippets from the
 *   0600 `<dataDir>/snippets.json`; corrupt or missing reads as an empty list
 * - `snippets.save {name,text}` → `{ ok, snippets, replaced? }` — upsert by exact name, so a
 *   duplicate replaces and answers `replaced: true`; text capped by a named constant
 * - `snippets.remove {name}` → `{ ok, snippets }` — removes one name and answers the redrawn list;
 *   a snippet is inert text and no snippets command ever dispatches a prompt
 * - `sessions.search {query,includeTool?,includeReasoning?}` → `{ ok, hits: [{ id, title, worktree,
 *   source, line, at, start }], total, more }` — case-insensitive literal search over every session's
 *   title, user, assistant and note lines; tool payloads and reasoning are skipped unless their flags
 *   are set, hits are capped and the remainder is counted as `more` rather than dropped silently
 * - `stats.daily` → `{ ok, days: [{ date, sessions, userTurns, assistantTurns, tokensIn?, tokensOut?,
 *   cost? }] }` — seven local days ending today, computed from the session metas and logs on disk;
 *   a field no usage event stored stays absent, so no money or token count is fabricated
 */

/**
 * Events the page reads through `poll`, never invokes. One in particular is not a
 * transcript item and has no state of its own:
 * - `limit` → `{ seq, at, type: "limit", source: "headers", remainingRequests?,
 *   limitRequests?, remainingTokens?, limitTokens? }` — one per provider response that
 *   carries at least one complete `(remaining, limit)` header pair. Header names match
 *   case-insensitively and only finite numbers are kept. A response with no complete pair
 *   emits nothing at all, so the page's LIMITS tray never appears without an event and
 *   never renders a missing header as zero.
 */
export const COMMANDS = [
	"session.list",
	"session.new",
	"session.open",
	"session.rename",
	"session.delete",
	"session.export",
	"session.import",
	"session.stats",
	"session.context",
	"session.move",
	"session.peek",
	"session.fork",
	"prompt",
	"queue",
	"cancel",
	"poll",
	"permission.answer",
	"question.answer",
	"settings.get",
	"ui.state",
	"settings.save",
	"mode.cycle",
	"about.get",
	"config.reload",
	"mcp.retry",
	"model.list",
	"worktree.pick",
	"worktree.recent",
	"worktree.branch",
	"worktree.checkout",
	"worktree.remove",
	"file.list",
	"file.read",
	"files.search",
	"diff",
	"compact",
	"undo",
	"redo",
	"jobs",
	"schedule",
	"unread.list",
	"unread.seen",
	"session.goal",
	"ask",
	"todo.list",
	"server.status",
	"server.token",
	"projects.list",
	"projects.save",
	"skills.list",
	"commands.search",
	"review.comments",
	"git.status",
	"git.init",
	"snippets.list",
	"snippets.save",
	"snippets.remove",
	"sessions.search",
	"stats.daily",
] as const;

/** The name the page passes to `window.crust.invoke`. */
export const NAMESPACE = "app" as const;
