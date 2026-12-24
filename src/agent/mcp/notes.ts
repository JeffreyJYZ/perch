/** The exact transcript lines MCP writes. Each names the server, never just the tool. */

export function connectedNote(server: string, tools: number): string {
	return `mcp ${server} connected: ${tools} tools`;
}

export function failedNote(server: string, reason: string): string {
	return `mcp ${server} failed: ${reason}`;
}

export function callNote(server: string, tool: string, ok: boolean): string {
	return `mcp ${server}.${tool}: ${ok ? "ok" : "failed"}`;
}

export function removedNote(server: string, tools: number): string {
	return `mcp ${server} exited, ${tools} tools removed`;
}

/** One line, bounded: a server's stderr must not spill a paragraph into the transcript. */
export function oneLine(value: unknown): string {
	const text = (value instanceof Error ? value.message : String(value)).replace(/\s+/g, " ").trim();
	return text.length > 300 ? `${text.slice(0, 297)}...` : text;
}
