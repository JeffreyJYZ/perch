// Prompt box. Enter sends, Shift+Enter newline, Esc clears then cancels a running turn.
// Images ride below the textarea; a leading `/` opens the command list. Markup lives in
// index.html; composer-dom.js adopts it (or builds the same shape for a test root).

import { acceptFiles, visionRefusal, drawChips as drawChipsInto } from "./attach.js";
import { mount as mountActivityChips } from "./activity-chips.js";
import { mountCommandList } from "./command-list.js";
import { DISABLED_PLACEHOLDER, NO_MODEL_PLACEHOLDER, buildComposer, setDisabled, setSendReason } from "./composer-dom.js";
import { QUEUE_HINT, SEND_HINT, sendReason } from "./composer-reasons.js";
import { mount as mountMode } from "./composer-mode.js";
import { grow } from "./composer-height.js";
import { mountAddons } from "./composer-addons.js";
import { activeKey, mountHistory } from "./prompt-history.js";
import { modelValue } from "./header-facts.js";

const msg = (e) => (e == null ? "request failed" : typeof e === "string" ? e : e.message || String(e));

export function mount(root, ctx) {
	const { form, ta, chips, file, pick, send, stop, note, hint, foot } = buildComposer(root);
	if (!form.parentNode && !form.parent) root.append(form);
	mountActivityChips(root, ctx, form);
	// Build/Plan is the composer's own control; the backend refuses mutating calls in Plan.
	if (foot) mountMode(foot, ctx);

	const pending = { attachments: [], loading: 0 };
	const setNote = (text) => { note.textContent = text; };
	const sessionId = () => ctx.state.get?.("activeId") ?? ctx.state.activeId ?? null;
	const history = mountHistory(ta, ctx, () => activeKey(ctx));

	const running = () => ctx.state.turn === "running";
	const waiting = () => !!ctx.state.approval;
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
		const noSession = sessionId() == null;
		const noModel = !noSession && !modelValue(ctx);
		const off = noSession || noModel;
		setDisabled({ form, ta, pick, send, hint }, off, noModel ? NO_MODEL_PLACEHOLDER : DISABLED_PLACEHOLDER);
		if (off || waiting()) commands.close();
		// Running is not a refusal: the button stays Send and queues the next prompt.
		const empty = ta.value.trim().length === 0 && pending.attachments.length === 0;
		send.disabled = off || empty || waiting() || pending.loading > 0;
		send.textContent = waiting() ? "Waiting for approval" : "Send";
		const reason = sendReason({
			noSession, noModel, waiting: waiting(), loading: pending.loading > 0, empty,
		});
		hint.textContent = reason ?? (running() ? QUEUE_HINT : SEND_HINT);
		setSendReason(send, hint, send.disabled ? reason : null);
		stop.hidden = off || !running() || waiting();
	}
	const takeFiles = (files) => {
		if (sessionId() == null || !modelValue(ctx)) return;
		acceptFiles(files, pending, setNote, update);
	};

	function submit() {
		commands.close();
		const id = sessionId();
		// No session or no model: no note, no send. The disabled field already said why.
		if (id == null || !modelValue(ctx)) return;
		if (waiting()) return;
		const text = ta.value.trim();
		if (!text && pending.attachments.length === 0) {
			setNote("Prompt: write something or attach an image before sending.");
			return;
		}
		if (pending.attachments.length) {
			const refusal = visionRefusal(ctx.state.get("settings")?.model, ctx.state.get("models"));
			if (refusal) {
				setNote(refusal);
				return;
			}
		}
		history.record(text);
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
		const id = sessionId();
		if (id == null) return;
		act("prompt.cancel", { id }, "Stop: could not cancel the turn");
	}

	function onKey(ev) {
		// Disabled: Escape and `/` do nothing at all, not even clear a draft.
		if (sessionId() == null || !modelValue(ctx)) return;
		if (commands.onKey(ev)) return;
		if (waiting()) return;
		if (history.onKey(ev)) return;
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
	pick.addEventListener("click", () => {
		if (sessionId() == null || !modelValue(ctx)) return;
		file.click();
	});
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
	mountAddons(root, ctx, ta);
}
