// Prompt box. Enter sends, Shift+Enter newline, Esc clears then cancels a running turn.
// Images ride below the textarea; a leading `/` opens the command list. Markup lives in
// index.html; composer-dom.js adopts it (or builds the same shape for a test root).

import { acceptFiles, visionRefusal, drawChips as drawChipsInto } from "./attach.js";
import { mount as mountActivityChips } from "./activity-chips.js";
import { mountCommandList } from "./command-list.js";
import { DISABLED_PLACEHOLDER, NO_MODEL_PLACEHOLDER, PLACEHOLDER, buildComposer, setDisabled, setSendReason } from "./composer-dom.js";
import { sendReason } from "./composer-reasons.js";
import { mountMode } from "./composer-mode.js";
import { mount as mountMenu } from "./composer-menu.js";
import { toggleDock } from "./jobs.js";
import { mount as mountTip } from "./composer-tip.js";
import { grow } from "./composer-height.js";
import { mountAddons } from "./composer-addons.js";
import { invoke } from "./composer-invoke.js";
import { activeKey, mountHistory } from "./prompt-history.js";
import { modelValue } from "./header-facts.js";
import { overflowSvg } from "./tab-menu-focus.js";

export function mount(root, ctx) {
	const parts = buildComposer(root);
	const { form, ta, chips, file, pick, send, stop, note, reason, dockToggle } = parts;
	if (!form.parentNode && !form.parent) root.append(form);
	mountActivityChips(root, ctx, form);
	const doc = root?.ownerDocument ?? globalThis.document;
	// The shipped button starts empty; the tab strip's shared SVG gives it an icon.
	parts.overflow?.replaceChildren?.(overflowSvg(doc));
	// Mode paints a prefix; the overflow owns every other control in the bar.
	const mode = mountMode(ctx, parts.prefix, parts.inputWrap);
	const menu = mountMenu(doc, ctx, { menu: parts.menu, overflow: parts.overflow, pick, mode });
	const tip = mountTip(parts.tip);

	const pending = { attachments: [], loading: 0 };
	const setNote = (text) => { note.textContent = text; };
	const sessionId = () => ctx.state.get?.("activeId") ?? ctx.state.activeId ?? null;
	const history = mountHistory(ta, ctx, () => activeKey(ctx));

	const running = () => ctx.state.turn === "running";
	const waiting = () => !!ctx.state.approval;
	const { act, sendPrompt } = invoke(ctx, setNote);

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
		const waitingNow = waiting();
		const empty = ta.value.trim().length === 0 && pending.attachments.length === 0;
		const blocked = sendReason({
			noSession, noModel, waiting: waitingNow, loading: pending.loading > 0, empty,
		});
		// A blocking reason is the placeholder; the sr-only node carries the same
		// explanation for aria-describedby. No hint node sits in the bar.
		// Empty draft keeps the inviting placeholder; real blockers take it over.
		const placeholder = noSession
			? DISABLED_PLACEHOLDER
			: noModel ? NO_MODEL_PLACEHOLDER : waitingNow || pending.loading > 0 ? blocked : PLACEHOLDER;
		setDisabled({ form, ta, pick, send, reason }, off, placeholder);
		if (off || waitingNow) {
			commands.close();
			menu.hide();
		}
		// Running is not a refusal: the button stays Send and queues the next prompt.
		send.disabled = off || empty || waitingNow || pending.loading > 0;
		send.textContent = waitingNow ? "Waiting for approval" : "Send";
		setSendReason(send, reason, send.disabled ? blocked : null);
		stop.hidden = off || !running() || waitingNow;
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
		tip.once();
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
	pick?.addEventListener?.("click", () => {
		if (sessionId() == null || !modelValue(ctx)) return;
		file.click();
	});
	file?.addEventListener?.("change", () => {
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
	send?.addEventListener?.("click", submit);
	stop?.addEventListener?.("click", cancel);
	dockToggle?.addEventListener?.("click", () => toggleDock());

	ctx.subscribe(update);
	update();
	mountAddons(root, ctx, ta);
	return { ...parts, mode, menuController: menu, tipController: tip };
}
