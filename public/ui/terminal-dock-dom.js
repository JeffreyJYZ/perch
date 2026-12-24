// Wave 93i dock DOM. One frame, one label row, one pinned input row. The pty
// output is a <pre> whose lines are painted by terminal-lines.js; no nested
// bordered boxes and no placeholder pretending to be an input.
import { DEFAULT_CHORDS } from "./keymap-catalog.js";

export function buildDock(doc) {
	const host = doc.createElement("div");
	host.id = "terminal-dock";
	host.className = "terminal-dock";
	host.hidden = true;

	const bar = doc.createElement("div");
	bar.className = "terminal-bar";
	const title = doc.createElement("span");
	title.className = "terminal-title";
	title.textContent = "Terminal";
	const closeButton = doc.createElement("button");
	closeButton.type = "button";
	closeButton.className = "terminal-close icon-button";
	closeButton.textContent = "×";
	closeButton.setAttribute("aria-label", "Close terminal");
	closeButton.setAttribute("title", "Close terminal");
	bar.append(title, closeButton);

	const frame = doc.createElement("div");
	frame.className = "terminal-frame";
	const log = doc.createElement("pre");
	log.id = "terminal-log";
	log.className = "terminal-log";
	log.setAttribute("role", "log");
	log.setAttribute("aria-label", "Terminal output");

	const empty = doc.createElement("div");
	empty.className = "terminal-empty";
	const emptyLine = doc.createElement("span");
	emptyLine.className = "terminal-empty-line";
	emptyLine.textContent = "No output yet. Command output appears here after each run.";
	const emptyChord = doc.createElement("span");
	emptyChord.className = "terminal-empty-chord";
	emptyChord.textContent = `${DEFAULT_CHORDS.toggleTerminal} focuses the terminal`;
	empty.append(emptyLine, emptyChord);

	const inputRow = doc.createElement("div");
	inputRow.className = "terminal-input-line";
	const prompt = doc.createElement("span");
	prompt.className = "terminal-prompt";
	prompt.textContent = "›";
	prompt.setAttribute("aria-hidden", "true");
	const input = doc.createElement("input");
	input.type = "text";
	input.className = "terminal-input";
	input.setAttribute("aria-label", "Terminal input");
	input.setAttribute("placeholder", "run a command…");
	input.autocomplete = "off";
	input.setAttribute("autocapitalize", "off");
	input.setAttribute("spellcheck", "false");
	inputRow.append(prompt, input);
	frame.append(log, empty, inputRow);

	const line = doc.createElement("p");
	line.className = "terminal-error";
	line.setAttribute("role", "status");
	line.setAttribute("aria-live", "polite");
	host.append(bar, frame, line);
	return { host, bar, title, closeButton, frame, log, empty, prompt, inputRow, input, line };
}
