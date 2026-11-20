// Prompt box. Enter sends, Shift+Enter newline, Esc clears the draft then cancels a running turn.

function msg(e) {
	if (e == null) return "request failed";
	return typeof e === "string" ? e : e.message || String(e);
}

export function mount(root, ctx) {
	const form = document.createElement("form");
	form.className = "composer";

	const label = document.createElement("label");
	label.className = "label";
	label.textContent = "Prompt";
	const ta = document.createElement("textarea");
	ta.className = "composer-input";
	ta.rows = 3;
	label.append(ta);

	const hint = document.createElement("p");
	hint.className = "composer-hint";
	hint.textContent = "Enter send · Shift+Enter newline · Esc clears the draft; Esc again cancels a running turn";
	const note = document.createElement("p");
	note.className = "control-note";
	note.setAttribute("aria-live", "polite");

	const bar = document.createElement("div");
	bar.className = "composer-bar";
	const send = document.createElement("button");
	send.type = "submit";
	send.textContent = "Send";
	const stop = document.createElement("button");
	stop.type = "button";
	stop.textContent = "Stop";
	stop.hidden = true;
	bar.append(send, stop);

	form.append(label, hint, note, bar);
	root.append(form);

	function running() {
		return ctx.state.turn === "running";
	}
	function waiting() {
		return !!ctx.state.approval; // the approval card owns the keyboard while up
	}
	function act(name, args, fail) {
		note.textContent = "";
		try {
			Promise.resolve(ctx.command(name, args)).catch((e) => {
				note.textContent = fail + " — " + msg(e);
			});
		} catch (e) {
			note.textContent = fail + " — " + msg(e);
		}
	}
	function update() {
		send.disabled = ta.value.trim().length === 0 || running() || waiting();
		send.textContent = waiting() ? "Waiting for approval" : "Send";
		stop.hidden = !running() || waiting();
	}

	function submit() {
		if (waiting()) return;
		const text = ta.value.trim();
		if (!text) {
			note.textContent = "Prompt: write something before sending.";
			return;
		}
		const id = ctx.state.activeId;
		if (!id) {
			note.textContent = "Prompt: open a session first.";
			return;
		}
		ta.value = "";
		act("prompt.send", { id, text }, "Prompt: not sent");
		update();
	}

	function cancel() {
		if (waiting()) return;
		const id = ctx.state.activeId;
		if (!id) {
			note.textContent = "Stop: no active session.";
			return;
		}
		act("prompt.cancel", { id }, "Stop: could not cancel the turn");
	}

	function onKey(ev) {
		if (waiting()) return;
		if (ev.key === "Enter" && !ev.shiftKey) {
			ev.preventDefault();
			submit();
		} else if (ev.key === "Escape") {
			ev.preventDefault();
			if (ta.value.length) {
				ta.value = "";
				note.textContent = "Prompt: draft cleared.";
				update();
			} else if (running()) {
				note.textContent = "Turn: cancelling.";
				cancel();
			} else {
				note.textContent = "";
			}
		}
	}

	ta.addEventListener("input", update);
	ta.addEventListener("keydown", onKey);
	form.addEventListener("submit", (ev) => {
		ev.preventDefault();
		submit();
	});
	stop.addEventListener("click", cancel);

	ctx.subscribe(update);
	update();
}
