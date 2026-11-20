// One replacement error line per panel. A refusal names the fault here — never in the
// transcript and never in the banner — and stays until an event or a user action retries.

export function mountPanelError(root) {
	const line = document.createElement("p");
	line.className = "jobs-error";
	line.setAttribute("role", "status");
	line.setAttribute("aria-atomic", "true");
	line.hidden = true;
	return {
		line,
		get refused() {
			return !line.hidden;
		},
		show(sentence) {
			// One node, re-used: forty polls still leave exactly one line.
			if (!line.parent) root.appendChild(line);
			line.textContent = sentence;
			line.hidden = false;
		},
		clear() {
			const wasVisible = !line.hidden;
			line.textContent = "";
			line.hidden = true;
			line.remove();
			return wasVisible;
		},
	};
}

export function failureSentence(name, failure) {
	return `${name} refused: ${failure?.message ? String(failure.message) : String(failure)}`;
}
