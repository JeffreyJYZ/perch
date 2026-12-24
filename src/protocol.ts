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

/** One question the running turn is waiting on. The dock draws one button per option. */
export interface Question {
	id: string;
	text: string;
	options: string[];
}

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
	| { seq: number; at: number; type: "question"; question: Question }
	| { seq: number; at: number; type: "question-resolved"; id: string; answer: string }
	| { seq: number; at: number; type: "usage"; usage: UsageReport }
	| ({ seq: number; at: number; type: "limit" } & LimitReport)
	| { seq: number; at: number; type: "queue"; items: { text: string }[] }
	| { seq: number; at: number; type: "note"; text: string };

/** Rate-limit numbers from one provider response. A missing pair stays absent, never zero. */
export interface LimitReport {
	source: "headers";
	remainingRequests?: number;
	limitRequests?: number;
	remainingTokens?: number;
	limitTokens?: number;
}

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

/** The sessions-pane view. A filter over the one list, not a second list. */
export type SessionView = "all" | "recent" | "unread";

/** Composer mode. Plan is read-only: the tool loop refuses every mutating call. */
export type ToolMode = "build" | "plan";

/** Reasoning effort a variant row selects. Absent means the provider's own default. */
export type ModelVariant = "low" | "medium" | "high";

/** The five presets; "system" leaves the CSS default (green) in charge. */
export const ACCENTS = ["indigo", "teal", "amber", "green", "violet"] as const;
export type Accent = (typeof ACCENTS)[number]; export type AccentChoice = Accent | "system";

/** The settings the pane edits. The key is never sent to the page. */
export interface Settings {
	/** The provider's base URL, without a trailing slash: `https://openrouter.ai/api/v1`. */
	baseUrl: string;
	/** The model id the next turn asks. */
	model: string;
	/** Which palette the page draws with. */
	theme: "dark" | "light";
	/** Which accent hue the page draws with; "system" leaves the CSS default in charge. */
	accent: AccentChoice;
	/** Whether a key is stored, never the key itself. */
	keyStored: boolean;
	/** Which view the sessions pane filters by. Defaults to all. */
	sessionView: SessionView;
	/** Build runs every tool; Plan refuses the mutating ones in the backend loop. */
	mode: ToolMode;
	/** Reasoning effort for the next turn; absent sends no `reasoning` field at all. */
	variant?: ModelVariant;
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
	/** Absent means the provider did not state vision support, so images must be refused. */
	vision?: boolean;
}

/** An image attached to a prompt. `bytes` is base64, no `data:` prefix. */
export interface Attachment {
	name: string;
	mediaType: string;
	bytes: string;
}

/** Page and backend enforce the same caps before any request leaves. */
export const ATTACHMENT_LIMITS = { bytes: 10 * 1024 * 1024, files: 4 } as const;

/** Types the composer accepts; anything else gets a refusal naming the file. */
export const IMAGE_MEDIA_TYPES = ["image/png", "image/jpeg", "image/gif", "image/webp"] as const;

export function isImageMediaType(value: string): boolean {
	return (IMAGE_MEDIA_TYPES as readonly string[]).includes(value);
}

export function dataUrl(a: Attachment): string {
	return `data:${a.mediaType};base64,${a.bytes}`;
}

/** One OpenAI-compatible image content part. */
export function imagePart(a: Attachment): { type: "image_url"; image_url: { url: string } } {
	return { type: "image_url", image_url: { url: dataUrl(a) } };
}

/** Text alone, or text plus image parts in order. */
export function promptContent(text: string, attachments: readonly Attachment[] = []) {
	if (attachments.length === 0) return text;
	return [{ type: "text" as const, text }, ...attachments.map(imagePart)];
}

/** Refusal when the selected model's provider did not state vision support. */
export function visionRefusal(model: string): string {
	return `Images need a model whose provider states vision support; "${model}" does not state it.`;
}

/** Reads one raw provider model entry; undefined means vision was not stated. */
export function statedVision(raw: unknown): boolean | undefined {
	if (typeof raw !== "object" || raw === null) return undefined;
	const entry = raw as Record<string, unknown>;
	if (typeof entry.vision === "boolean") return entry.vision;
	const list = entry.input_modalities ?? entry.modalities;
	if (Array.isArray(list)) return list.some((v) => v === "image" || v === "image_url");
	return undefined;
}

// The command list and its page-side name live beside the contract they describe.
export { COMMANDS, NAMESPACE } from "./protocol/commands.ts";
