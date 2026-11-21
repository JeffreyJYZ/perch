// Inline title editor for one session row. Split from sidebar.js by responsibility:
// the rail owns rendering, this owns the temporary input and its Enter/Escape/blur end.

export function beginRename(li, select, oldTitle, id, act) {
	const input = document.createElement("input");
	input.type = "text";
	input.className = "session-rename";
	input.value = oldTitle;
	input.setAttribute("aria-label", "Session title");
	select.replaceWith(input);
	input.focus();
	input.select();
	let done = false;
	const finish = (save) => {
		if (done) return;
		done = true;
		const title = input.value.trim();
		if (!save) {
			act.setNote("");
			act.render();
			return;
		}
		if (!title) {
			act.setNote("Session title: enter a title.");
			act.render();
			return;
		}
		act.run("session.rename", { id, title }, "Rename session: could not rename");
	};
	input.addEventListener("keydown", (ev) => {
		if (ev.key === "Enter") {
			ev.preventDefault();
			finish(true);
		} else if (ev.key === "Escape") {
			ev.preventDefault();
			finish(false);
		}
	});
	input.addEventListener("blur", () => finish(false));
	return input;
}
