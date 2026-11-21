/**
 * The last request a session actually sent, kept in memory only.
 *
 * The loop snapshots the message list at the instant it hands it to the stream. Only a
 * role and its text are copied: the `Wire` object (base URL, API key, model) and any
 * header are never passed in, so neither can reach this store. A page that asks about
 * a session that never ran gets the same empty answer as one that asks about an id it
 * never knew — no refusal, because there is nothing private to hide here.
 */

export interface ContextLine {
	role: string;
	text: string;
}

export interface SessionContext {
	ok: true;
	system: string[];
	messages: ContextLine[];
}

type Args = Record<string, unknown>;

/** One shared store per process, keyed by session id. */
const last = new Map<string, SessionContext>();

const empty = (): SessionContext => ({ ok: true, system: [], messages: [] });

/** Text parts only: image parts carry bytes, which must never enter the capture. */
function contentText(content: unknown): string {
	if (typeof content === "string") return content;
	if (Array.isArray(content)) {
		return content
			.map((part) => {
				if (typeof part === "string") return part;
				if (!part || typeof part !== "object") return "";
				const item = part as { type?: unknown; text?: unknown };
				return item.type === "text" && typeof item.text === "string" ? item.text : "";
			})
			.join("");
	}
	return "";
}

/** Copy the roles and text out of the wire's message list, never the objects themselves. */
export function rememberRequest(session: string, messages: readonly unknown[]): void {
	const system: string[] = [];
	const body: ContextLine[] = [];
	for (const raw of messages) {
		if (!raw || typeof raw !== "object") continue;
		const message = raw as { role?: unknown; content?: unknown };
		const role = typeof message.role === "string" ? message.role : "";
		const text = contentText(message.content);
		if (role === "system") system.push(text);
		else body.push({ role, text });
	}
	last.set(session, { ok: true, system, messages: body });
}

/** A fresh copy: a page cannot mutate what the loop kept. */
export function sessionContext(id: unknown): SessionContext {
	if (typeof id !== "string") return empty();
	const found = last.get(id);
	if (!found) return empty();
	return {
		ok: true,
		system: [...found.system],
		messages: found.messages.map((line) => ({ role: line.role, text: line.text })),
	};
}

/** Session deletion drops the capture alongside the log and the bus. */
export function forgetContext(session: string): void {
	last.delete(session);
}

/** The page handler. An absent or unknown id is an empty answer, never a throw. */
export function sessionContextCommand(args: Args): SessionContext {
	return sessionContext(args.id);
}
