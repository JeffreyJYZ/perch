// Question dock. Self-mounts above the composer as one labelled region reused for every
// question: option buttons plus a single-line free-answer field. One answer per question;
// Escape hides without answering. No index.html host, no second dock, no bridge at load.

const STYLE_ID = "question-dock-style";
const STYLE_HREF = "/ui/question-dock.css";

function ensureStyles(doc) {
	const head = doc.head;
	if (!head?.appendChild || doc.getElementById?.(STYLE_ID)) return;
	const link = doc.createElement("link");
	link.id = STYLE_ID;
	link.setAttribute?.("rel", "stylesheet");
	link.setAttribute?.("href", STYLE_HREF);
	head.appendChild(link);
}

function problem(error) {
	return typeof error === "string" ? error : error?.message ?? String(error);
}

export function mount(ctx) {
	const doc = globalThis.document;
	const composer = doc?.getElementById?.("composer");
	const host = composer?.parentNode;
	if (!doc || !host?.insertBefore) return null;
	ensureStyles(doc);

	const dock = doc.createElement("section");
	dock.className = "question-dock";
	dock.setAttribute("role", "region");
	dock.setAttribute("aria-label", "Question");
	dock.hidden = true;

	const head = doc.createElement("h2");
	head.className = "label question-dock-label";
	head.textContent = "Needs you";
	const text = doc.createElement("p");
	text.className = "question-dock-text";
	text.setAttribute?.("aria-live", "polite");
	const options = doc.createElement("div");
	options.className = "question-dock-options";

	const form = doc.createElement("form");
	form.className = "question-dock-form";
	const label = doc.createElement("label");
	label.className = "sr-only";
	label.textContent = "Your answer";
	const input = doc.createElement("input");
	input.type = "text";
	input.id = "question-dock-input";
	input.className = "question-dock-input";
	input.setAttribute?.("autocomplete", "off");
	label.setAttribute?.("for", input.id);
	const send = doc.createElement("button");
	send.type = "submit";
	send.className = "question-dock-send primary";
	send.textContent = "Send";
	const note = doc.createElement("p");
	note.className = "control-note";
	note.setAttribute?.("aria-live", "polite");

	label.append(input);
	form.append(label, send);
	dock.append(head, text, options, form, note);

	let shownId = null;
	let answered = false;

	function show() {
		if (!dock.parentNode && !dock.parent) host.insertBefore(dock, composer);
		dock.hidden = false;
	}

	function hide() {
		dock.hidden = true;
		dock.remove();
	}

	function enableAll() {
		input.disabled = false;
		send.disabled = false;
		for (const button of options.children) button.disabled = false;
	}

	function answer(value) {
		const question = ctx.state?.question;
		if (answered || !question || question.id !== shownId) return;
		answered = true;
		input.disabled = true;
		send.disabled = true;
		for (const button of options.children) button.disabled = true;
		ctx.clearQuestionAlert?.();
		try {
			Promise.resolve(ctx.invoke?.("question.answer", { id: question.id, answer: value })).catch((error) => {
				answered = false;
				enableAll();
				note.textContent = "Answer failed: " + problem(error);
			});
		} catch (error) {
			answered = false;
			enableAll();
			note.textContent = "Answer failed: " + problem(error);
		}
	}

	form.addEventListener("submit", (event) => {
		event.preventDefault();
		const value = input.value.trim();
		if (value) answer(value);
	});

	// A single-line input still receives the IME-confirming Enter; isComposing guards it.
	input.addEventListener("keydown", (event) => {
		if (event.key !== "Enter") return;
		event.preventDefault();
		if (event.isComposing || event.keyCode === 229) return;
		const value = input.value.trim();
		if (value) answer(value);
	});

	// Capture at the document so Escape reaches the dock even when focus is elsewhere.
	function onKey(event) {
		if (dock.hidden || event.key !== "Escape") return;
		event.preventDefault();
		event.stopPropagation();
		hide(); // no answer: the backend keeps waiting
	}
	doc.addEventListener?.("keydown", onKey, true);

	function render() {
		const question = ctx.state?.question ?? null;
		if (!question) {
			if (shownId !== null) {
				hide();
				options.replaceChildren();
				shownId = null;
				answered = false;
			}
			return;
		}
		if (shownId === question.id) return; // same question: keep answered/dismissed state
		shownId = question.id;
		answered = false;
		note.textContent = "";
		input.value = "";
		text.textContent = typeof question.text === "string" ? question.text : "";
		options.replaceChildren();
		for (const option of Array.isArray(question.options) ? question.options : []) {
			const button = doc.createElement("button");
			button.type = "button";
			button.className = "question-dock-option";
			button.textContent = String(option);
			button.addEventListener("click", () => answer(String(option)));
			options.append(button);
		}
		enableAll();
		show();
	}

	ctx.subscribe?.(render);
	render();
	return { dock, render, answer };
}
