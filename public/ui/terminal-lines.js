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

const BOOT_RC = /shell-rc[\/\\]\.zshrc:source:\d+: no such file or directory/i;

/** Only the app's own boot shell emits this rc-sourcing line before any input. */
export function isBootShellNoise(line) {
	return BOOT_RC.test(String(line ?? ""));
}

/**
 * Drop one boot rc error, and only that exact line. `noiseLine` is remembered so
 * later frames from the same pty keep the same line hidden without dropping a
 * real line typed by the user.
 */
export function stripBootNoise(text, noiseLine = "") {
	const source = String(text ?? "");
	let dropped = noiseLine;
	if (!dropped && source.includes("\n")) {
		const first = source.slice(0, source.indexOf("\n"));
		if (isBootShellNoise(first)) dropped = first;
	}
	if (dropped && source.startsWith(`${dropped}\n`))
		return { text: source.slice(dropped.length + 1), noiseLine: dropped };
	return { text: source, noiseLine: dropped };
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
