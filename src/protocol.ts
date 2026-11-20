// The contract between the Bun backend and the page.
//
// The page talks to the backend through crust's `invoke`, which is request/response only, so a
// running turn is read by polling `agent.poll` with the last `seq` the page saw. Every event a turn
// produces is numbered from 1 for that session, so a poll can be replayed and a dropped page can
// re-read from where it was.

/** One session as the sidebar shows it. */
export interface SessionMeta {
	/** Stable id: the log file's stem, `YYYYMMDD-HHMMSS-<n>`. */
	id: string;
	/** What the person calls it: the first prompt, cut, or `/rename`. */
	title: string;
	/** The directory the session works in. */
	worktree: string;
	/** The model the last turn asked, `provider/model`. */
	model: string;
	/** Unix milliseconds. */
	createdAt: number;
	updatedAt: number;
}

/** One line of the transcript. The order of these is the order on screen. */
export type Item =
	| { kind: "user"; text: string }
	| { kind: "assistant"; text: string }
	| { kind: "reasoning"; text: string }
	| { kind: "note"; text: string }
	| {
			kind: "tool";
			/** The provider's call id, which is what its result answers. */
			id: string;
			name: string;
			status: "running" | "ok" | "failed" | "refused";
			output: string;
			/** What the call acted on, as its arguments name it: a path, a command, a pattern. */
			target?: string;
			/** A unified diff or the command line, when the approval card shows one. */
			preview?: string;
	  };

/** What the person answered an approval with. */
export type Decision = "once" | "session" | "reject";

/** An approval the running turn is waiting on. */
export interface PermissionRequest {
	/** Matches the tool call's id. */
	id: string;
	/** The tool, as the model named it. */
	tool: string;
	/** The path, command or pattern the call would act on. */
	target?: string;
	/** The diff, the command line, or the first lines of what it would write. */
	preview?: string;
}

/** Everything the page observes about a session, in order. */
export type AgentEvent =
	| { seq: number; at: number; type: "item"; item: Item }
	| { seq: number; at: number; type: "delta"; id: string; text: string }
	| { seq: number; at: number; type: "status"; turn: "idle" | "running" }
	| { seq: number; at: number; type: "permission"; request: PermissionRequest }
	| { seq: number; at: number; type: "permission-resolved"; id: string; decision: Decision }
	| { seq: number; at: number; type: "usage"; usage: UsageReport }
	| { seq: number; at: number; type: "note"; text: string };

/** One turn's token totals and money, as the provider stated them. */
export interface UsageReport {
	input: number;
	cacheRead: number;
	output: number;
	/** input + cacheRead. */
	prompt: number;
	contextWindow?: number;
	percent?: number;
	/** Absent means no stated price, not a free model. */
	cost?: number;
}

/** One poll's answer: the events after the page's cursor, and the cursor to ask with next. */
export interface Poll {
	cursor: number;
	events: AgentEvent[];
}

/** The settings the pane edits. The key is never sent to the page. */
export interface Settings {
	/** The provider's base URL, without a trailing slash: `https://openrouter.ai/api/v1`. */
	baseUrl: string;
	/** The model id the next turn asks. */
	model: string;
	/** Which palette the page draws with. */
	theme: "dark" | "light";
	/** Whether a key is stored, never the key itself. */
	keyStored: boolean;
}

/** One model as the provider lists it. */
export interface ModelInfo {
	id: string;
	/** What the picker shows: the provider's name, or the id when it names none. */
	name: string;
	/** The context window in tokens, when the provider states one. */
	context?: number;
	/** Per-token prices, when the provider states them. Absent means no money. */
	pricing?: { prompt?: number; completion?: number };
}

/**
 * The commands the page may call, all through `invoke("app", "<name>", args)`.
 *
 * - `session.list` → `SessionMeta[]`
 * - `session.new {worktree}` → `SessionMeta`
 * - `session.open {id}` → `{ meta: SessionMeta; items: Item[] }`
 * - `session.rename {id,title}` / `session.delete {id}` → `true`
 * - `prompt {id,text}` → `true` — the turn starts and its events arrive by polling
 * - `cancel {id}` → `true`
 * - `poll {id,cursor}` → `Poll`
 * - `permission.answer {id,request,decision}` → `true`
 * - `settings.get` → `Settings`
 * - `settings.save {baseUrl,model,theme,apiKey?}` → `Settings`
 * - `model.list` → `ModelInfo[]`
 * - `worktree.pick` → `{ path: string | null }` — the native folder picker
 * - `diff {id,path?}` → `{ ok, files: [{ path, diff }], truncated? }` or `{ ok: false, reason }`
 */
export const COMMANDS = [
	"session.list",
	"session.new",
	"session.open",
	"session.rename",
	"session.delete",
	"prompt",
	"cancel",
	"poll",
	"permission.answer",
	"settings.get",
	"settings.save",
	"model.list",
	"worktree.pick",
	"diff",
] as const;

/** The name the page passes to `window.crust.invoke`. */
export const NAMESPACE = "app" as const;
