// A one-off side question. No transcript history, no tools, no log write: the
// answer is a note on the page, so the next turn's request body never carries it.

import { chatUrl } from "./provider/url.ts";

export const ASK_SYSTEM =
	"Answer the question directly and briefly. You have no tools; do not pretend to use them.";

export interface AskWire {
	baseUrl: string;
	apiKey: string;
	model: string;
}

export interface AskArgs {
	id: string;
	text: string;
	wire: () => AskWire;
}

export interface AskAnswer {
	ok: true;
	text: string;
}

type Obj = Record<string, unknown>;
const isObj = (value: unknown): value is Obj => typeof value === "object" && value !== null;

function answerOf(body: unknown): string {
	if (!isObj(body) || !Array.isArray(body.choices)) return "";
	const first = body.choices[0];
	if (!isObj(first) || !isObj(first.message)) return "";
	return typeof first.message.content === "string" ? first.message.content.trim() : "";
}

/** One completion, then return. The id validates the caller; nothing is appended anywhere. */
export async function ask({ id, text, wire }: AskArgs): Promise<AskAnswer> {
	if (!id) throw new Error("ask needs a session id");
	const question = text.trim();
	if (!question) throw new Error("ask needs a question");
	let current: AskWire;
	try {
		current = wire();
	} catch {
		throw new Error("ask needs a model and a key");
	}
	if (!current.model || !current.apiKey) throw new Error("ask needs a model and a key");

	const response = await globalThis.fetch(chatUrl(current.baseUrl), {
		method: "POST",
		headers: {
			"content-type": "application/json",
			accept: "application/json",
			authorization: `Bearer ${current.apiKey}`,
		},
		body: JSON.stringify({
			model: current.model,
			messages: [
				{ role: "system", content: ASK_SYSTEM },
				{ role: "user", content: question },
			],
			stream: false,
		}),
	});
	if (!response.ok) {
		let body = "";
		try {
			body = await response.text();
		} catch {
			// the status is enough
		}
		throw new Error(`ask failed: ${response.status} ${body.slice(0, 120)}`);
	}
	let parsed: unknown;
	try {
		parsed = await response.json();
	} catch {
		throw new Error("ask failed: response is not JSON");
	}
	return { ok: true, text: answerOf(parsed) };
}
