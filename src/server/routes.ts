/**
 * The transport surface. Every route calls the same dispatch the page commands use, so a prompt
 * from HTTP and a prompt from the window take one path through the loop. Health is the only
 * unauthenticated route and it answers one field and nothing else.
 */
import type { SessionMeta } from "../protocol.ts";

export type Dispatch = (name: string, args?: Record<string, unknown>) => unknown | Promise<unknown>;

export interface RouteDeps {
	dispatch: Dispatch;
	list: () => SessionMeta[];
	token: string;
}

const json = (body: unknown, status = 200): Response =>
	Response.json(body, { status, headers: { "content-type": "application/json" } });

/** A wrong/missing token gets 401 with no id, no route, no hint of what exists. */
function authorized(header: string | null, token: string): boolean {
	if (!header?.startsWith("Bearer ")) return false;
	const given = header.slice(7);
	if (given.length !== token.length) return false;
	let diff = 0;
	for (let i = 0; i < given.length; i++) diff |= given.charCodeAt(i) ^ token.charCodeAt(i);
	return diff === 0;
}

export async function handle(req: Request, deps: RouteDeps): Promise<Response> {
	const url = new URL(req.url);
	if (req.method === "GET" && url.pathname === "/health") return json({ ok: true });
	if (!authorized(req.headers.get("authorization"), deps.token)) {
		return json({ error: "unauthorized" }, 401);
	}

	if (req.method === "GET" && url.pathname === "/sessions") {
		const worktree = url.searchParams.get("worktree");
		const all = deps.list();
		return json(worktree === null ? all : all.filter((meta) => meta.worktree === worktree));
	}

	const match = /^\/sessions\/([^/]+)\/(events|prompt|cancel)$/.exec(url.pathname);
	if (!match) return json({ error: "not found" }, 404);
	const id = match[1] as string;
	const action = match[2] as string;
	if (!deps.list().some((meta) => meta.id === id)) {
		return json({ error: "session not found", id }, 404);
	}

	if (action === "events" && req.method === "GET") {
		const raw = url.searchParams.get("since");
		const cursor = raw !== null && /^\d+$/.test(raw) ? Number(raw) : 0;
		return json(await deps.dispatch("poll", { id, cursor }));
	}
	if (action === "prompt" && req.method === "POST") {
		let body: unknown;
		try {
			body = await req.json();
		} catch {
			return json({ error: "bad json" }, 400);
		}
		if (body === null || typeof body !== "object") return json({ error: "bad request" }, 400);
		const input = body as Record<string, unknown>;
		const text = typeof input.text === "string" ? input.text : "";
		if (text.trim() === "") return json({ error: "empty prompt" }, 400);
		await deps.dispatch("prompt", {
			id,
			text,
			...(input.attachments === undefined ? {} : { attachments: input.attachments }),
		});
		return json({ ok: true });
	}
	if (action === "cancel" && req.method === "POST") {
		await deps.dispatch("cancel", { id });
		return json({ ok: true });
	}
	return json({ error: "not found" }, 404);
}
