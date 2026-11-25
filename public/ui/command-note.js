// Renders a `/` command answer: a sentence plus optional per-file diff blocks.
// Kept beside transcript.js to respect its 200-line cap — `make` and `label`
// are injected so this file never imports the builders that import it.

export function buildCommandNote(item, { make, label }) {
	const node = make("tr-item tr-command", "section");
	node.append(label("Command"));

	const body = make("tr-command-body");
	let textEl = null;
	if (item.text) {
		textEl = make("tr-command-text");
		textEl.style.whiteSpace = "pre-wrap";
		textEl.textContent = item.text;
		body.append(textEl);
	}
	for (const file of item.blocks ?? []) {
		const path = make("tr-command-path");
		path.textContent = file.path ?? "";
		const diff = make("tr-command-diff", "pre");
		diff.style.whiteSpace = "pre-wrap";
		diff.style.fontFamily = "var(--mono)";
		diff.textContent = file.diff ?? "";
		body.append(path, diff);
	}
	node.append(body);
	return { node, textEl };
}
