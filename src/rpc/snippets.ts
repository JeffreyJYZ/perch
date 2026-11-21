// Page commands for saved prompt snippets. A snippet is inert text: picking one
// edits the composer draft, and only the composer's own Send can start a turn.
// Nothing here reads a session, emits an event or dispatches a prompt.
import { listSnippets, removeSnippet, saveSnippet, type Snippet } from "../store/snippets.ts";

type Args = Record<string, unknown>;

function text(args: Args, key: string): string {
	const value = args[key];
	return typeof value === "string" ? value : "";
}

export interface SnippetsAnswer {
	ok: true;
	snippets: Snippet[];
	replaced?: true;
}

export function snippetsListCommand(): SnippetsAnswer {
	return { ok: true, snippets: listSnippets() };
}

/** The answer's `replaced` flag is the confirmation semantics for a duplicate name. */
export function snippetsSaveCommand(args: Args): SnippetsAnswer {
	const { list, replaced } = saveSnippet(text(args, "name"), text(args, "text"));
	return { ok: true, snippets: list, ...(replaced ? { replaced: true } : {}) };
}

export function snippetsRemoveCommand(args: Args): SnippetsAnswer {
	return { ok: true, snippets: removeSnippet(text(args, "name")) };
}

/** Spread into extraCommands so the COMMANDS coverage gate sees one handler per name. */
export const snippetsCommands = {
	"snippets.list": snippetsListCommand,
	"snippets.save": snippetsSaveCommand,
	"snippets.remove": snippetsRemoveCommand,
};
