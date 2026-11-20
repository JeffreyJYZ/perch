// Prompt box. Enter sends, Shift+Enter newline, Esc clears the draft then cancels a running turn.
// Images ride below the text: file button or drag-drop, a chip per image with a remove control,
// then base64 attachments on the prompt.send payload. A leading `/` opens the command list.

import { acceptFiles, visionRefusal, drawChips as drawChipsInto } from "./attach.js";
import { mountCommandList } from "./command-list.js";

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

	const attachRow = document.createElement("div");
	attachRow.className = "composer-attachments";
	const file = document.createElement("input");
	file.type = "file";
	file.accept = "image/png,image/jpeg,image/gif,image/webp";
	file.multiple = true;
	file.hidden = true;
	const pick = document.createElement("button");
	pick.type = "button";
	pick.className = "attach-pick";
	pick.textContent = "Attach image";
	const chips = document.createElement("div");
	chips.className = "attach-chips";
	attachRow.append(pick, file, chips);

	const hint = document.createElement("p");
	hint.className = "composer-hint";
	hint.textContent = "Enter send · Shift+Enter newline · drop images here · Esc clears the draft; Esc again cancels a running turn · / commands";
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
	form.append(label, attachRow, hint, note, bar);
	root.append(form);

	const pending = { attachments: [], loading: 0 };
	const setNote = (text) => {
		note.textContent = text;
	};
	function running() {
		return ctx.state.turn === "running";
	}
	function waiting() {
		return !!ctx.state.approval;
	}
	function act(name, args, fail) {
		setNote("");
		try {
			Promise.resolve(ctx.command(name, args)).catch((e) => {
				setNote(fail + " — " + msg(e));
			});
		} catch (e) {
			setNote(fail + " — " + msg(e));
		}
	}

	// The command list owns its own DOM and keys; it reads the textarea and calls
	// back into `update`/`run`. It only opens while the value is a bare `/name`.
	const commands = mountCommandList(root, ta, ctx, {
		waiting,
		update,
		setNote,
		run: (text) => act("command.run", { text }, "Command: could not run"),
	});

	function drawChips() {
		drawChipsInto(chips, pending.attachments, (a) => {
			pending.attachments = pending.attachments.filter((x) => x !== a);
			update();
		});
	}
	function update() {
		drawChips();
		if (waiting()) commands.close();
		send.disabled =
			(ta.value.trim().length === 0 && pending.attachments.length === 0) ||
			running() ||
			waiting() ||
			pending.loading > 0;
		send.textContent = waiting() ? "Waiting for approval" : "Send";
		stop.hidden = !running() || waiting();
	}
	const takeFiles = (files) => acceptFiles(files, pending, setNote, update);

	function submit() {
		commands.close();
		if (waiting()) return;
		const text = ta.value.trim();
		if (!text && pending.attachments.length === 0) {
			setNote("Prompt: write something or attach an image before sending.");
			return;
		}
		const id = ctx.state.activeId;
		if (!id) {
			setNote("Prompt: open a session first.");
			return;
		}
		if (pending.attachments.length) {
			const refusal = visionRefusal(ctx.state.get("settings")?.model, ctx.state.get("models"));
			if (refusal) {
				setNote(refusal);
				return;
			}
		}
		const args = { id, text };
		if (pending.attachments.length) args.attachments = pending.attachments.slice();
		ta.value = "";
		pending.attachments = [];
		act("prompt.send", args, "Prompt: not sent");
		update();
	}

	function cancel() {
		commands.close();
		if (waiting()) return;
		const id = ctx.state.activeId;
		if (!id) {
			setNote("Stop: no active session.");
			return;
		}
		act("prompt.cancel", { id }, "Stop: could not cancel the turn");
	}

	function onKey(ev) {
		if (commands.onKey(ev)) return;
		if (waiting()) return;
		if (ev.key === "Enter" && !ev.shiftKey) {
			ev.preventDefault();
			submit();
		} else if (ev.key === "Escape") {
			ev.preventDefault();
			if (ta.value.length || pending.attachments.length) {
				ta.value = "";
				pending.attachments = [];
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

	ta.addEventListener("input", () => {
		update();
		commands.onInput();
	});
	ta.addEventListener("keydown", onKey);
	pick.addEventListener("click", () => file.click());
	file.addEventListener("change", () => {
		takeFiles(file.files);
		file.value = "";
	});
	form.addEventListener("dragover", (ev) => {
		ev.preventDefault();
		form.classList.add("dragging");
	});
	form.addEventListener("dragleave", () => form.classList.remove("dragging"));
	form.addEventListener("drop", (ev) => {
		ev.preventDefault();
		form.classList.remove("dragging");
		takeFiles(ev.dataTransfer?.files);
	});
	form.addEventListener("submit", (ev) => {
		ev.preventDefault();
		submit();
	});
	stop.addEventListener("click", cancel);

	ctx.subscribe(update);
	update();
}
