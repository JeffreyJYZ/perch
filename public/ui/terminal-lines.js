// Terminal output classification. The pty is a byte stream with no metadata, so
// lines are typed by their own shape: an echoed submitted command, an explicit
// prompt glyph, or an error sentence. Every line keeps its bytes verbatim.

export const LINE_CLASS = Object.freeze({
	command: "terminal-line--command",
	stdout: "terminal-line--stdout",
	stderr: "terminal-line--stderr",
});

const ERROR = /\b(error|fatal|panic|failed|denied)\b|\b(no such file|command not found|not found)\b/i;

/** One output line -> command, stderr or stdout. Command wins over error tint. */
export function classifyLine(line, submitted = "") {
	const text = String(line ?? "");
	if (/^\s*[$›]\s/.test(text)) return "command";
	if (submitted && text.trimEnd().endsWith(submitted)) return "command";
	if (ERROR.test(text)) return "stderr";
	return "stdout";
}

/**
 * Paint the screen into the log as classified spans. Newlines stay inside the
 * last span of each line, so textContent is byte-equal to the pty screen.
 */
export function paintOutput(log, text, doc = globalThis.document, submitted = "") {
	if (!log) return log;
	const source = String(text ?? "");
	if (!source) {
		log.replaceChildren();
		return log;
	}
	const lines = source.split("\n");
	log.replaceChildren(...lines.map((line, index) => {
		const node = doc.createElement("span");
		node.className = `terminal-line ${LINE_CLASS[classifyLine(line, submitted)]}`;
		node.textContent = line + (index < lines.length - 1 ? "\n" : "");
		return node;
	}));
	return log;
}
