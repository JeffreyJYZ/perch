// Permission card. Takes focus when a request appears; 1/2/3 answer, Escape rejects.

function msg(e) {
	if (e == null) return "request failed";
	return typeof e === "string" ? e : e.message || String(e);
}

const KEYS = { "1": "once", "2": "session", "3": "reject", Escape: "reject" };

export function mount(root, ctx) {
	const card = document.createElement("section");
	card.className = "approval";
	card.tabIndex = -1;
	card.setAttribute("role", "group");
	card.setAttribute("aria-label", "Permission request");
	card.hidden = true;

	const head = document.createElement("h2");
	// The 10px `.label` head writes the state; it is not carried by colour alone.
	head.className = "label approval-needs-you";
	head.textContent = "NEEDS YOU";
	const tool = document.createElement("p");
	tool.className = "approval-tool";
	const target = document.createElement("p");
	target.className = "approval-target";
	const pre = document.createElement("pre");
	pre.className = "approval-preview";
	const note = document.createElement("p");
	note.className = "control-note";
	note.setAttribute("aria-live", "assertive");

	const bar = document.createElement("div");
	bar.className = "approval-bar";
	for (const [key, decision, text] of [
		["1", "once", "Once (1)"],
		["2", "session", "For session (2)"],
		["3", "reject", "Reject (3 / Esc)"],
	]) {
		const b = document.createElement("button");
		b.type = "button";
		b.textContent = text;
		b.addEventListener("click", () => answer(decision));
		bar.append(b);
	}
	card.append(head, tool, target, pre, note, bar);
	root.append(card);

	let shownId = null;

	function answer(decision) {
		const req = ctx.state.approval;
		if (!req) {
			note.textContent = "Approval: nothing to answer.";
			return;
		}
		note.textContent = "";
		try {
			Promise.resolve(ctx.command("approval.answer", { id: req.id, decision })).catch((e) => {
				note.textContent = "Approval: " + msg(e);
			});
		} catch (e) {
			note.textContent = "Approval: " + msg(e);
		}
	}

	// Capture on document so a synthetic key aimed at the body still reaches the card.
	function onKey(ev) {
		if (card.hidden) return;
		const decision = KEYS[ev.key];
		if (!decision) return;
		ev.preventDefault();
		ev.stopPropagation();
		answer(decision);
	}
	document.addEventListener("keydown", onKey, true);

	function render() {
		const req = ctx.state.approval || null;
		if (!req) {
			if (shownId !== null) {
				card.hidden = true;
				shownId = null;
				note.textContent = "";
			}
			return;
		}
		const appeared = shownId !== req.id;
		shownId = req.id;
		card.hidden = false;
		tool.textContent = "Tool: " + (req.tool || "unknown");
		target.textContent = "Target: " + (req.target || "not named");
		pre.textContent = req.preview || "";
		pre.hidden = !req.preview;
		if (appeared) {
			note.textContent = "";
			card.focus(); // keys land here, not on the page body
		}
	}

	ctx.subscribe(render);
	render();
}
