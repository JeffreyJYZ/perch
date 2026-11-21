// Prompt box. Enter sends, Shift+Enter newline, Esc clears the draft then cancels a running turn.
// Images ride below the textarea: file button or drag-drop, a chip per image with a remove control,
// then base64 attachments on the prompt.send payload. A leading `/` opens the command list.
// Markup lives in index.html; composer-dom.js adopts it (or builds the same shape for a test root).

import { acceptFiles, visionRefusal, drawChips as drawChipsInto } from "./attach.js";
import { mount as mountActivityChips } from "./activity-chips.js";
import { mountCommandList } from "./command-list.js";
import { buildComposer } from "./composer-dom.js";
import { grow } from "./composer-height.js";
import { mount as mountGoalLine } from "./goal-line.js";
import { mount as mountTodoPill } from "./todo-pill.js";

function msg(e) {
	if (e == null) return "request failed";
	return typeof e === "string" ? e : e.message || String(e);
}

export function mount(root, ctx) {
	const { form, ta, chips, file, pick, send, stop, note, hint } = buildComposer(root);
	if (!form.parentNode && !form.parent) root.append(form);
	mountActivityChips(root, ctx, form);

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

	// The answer's position draws the new chip now; the queue event that follows only redraws.
	function sendPrompt(args) {
		setNote("");
		try {
			Promise.resolve(ctx.command("prompt.send", args))
				.then((answer) => {
					const at = answer?.queued ? answer.position : undefined;
					if (!Number.isInteger(at) || !ctx.state.set) return;
					const items = (ctx.state.get("queue") ?? []).slice();
					items[at - 1] = { text: args.text };
					ctx.state.set("queue", items);
				})
				.catch((e) => setNote("Prompt: not sent — " + msg(e)));
		} catch (e) {
			setNote("Prompt: not sent — " + msg(e));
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
		grow(ta);
		if (waiting()) commands.close();
		// Running is not a refusal: the button stays Send and queues the next prompt.
		send.disabled =
			(ta.value.trim().length === 0 && pending.attachments.length === 0) ||
			waiting() ||
			pending.loading > 0;
		send.textContent = waiting() ? "Waiting for approval" : "Send";
		hint.textContent = running()
			? "Enter queues · Shift+Enter newline · / commands"
			: "Enter send · Shift+Enter newline · / commands";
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
		if (running()) args.delivery = "queue";
		ta.value = "";
		pending.attachments = [];
		sendPrompt(args);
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
				setNote("Prompt: draft cleared.");
				update();
			} else if (running()) {
				setNote("Turn: cancelling.");
				cancel();
			} else {
				setNote("");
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
	send.addEventListener("click", submit);
	stop.addEventListener("click", cancel);

	ctx.subscribe(update);
	update();
	mountGoalLine(root, ctx, ta);
	mountTodoPill(root, ctx, ta);
}
