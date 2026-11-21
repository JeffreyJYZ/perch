// Build/Plan segmented control in the composer. This control only states the choice:
// the backend tool loop is where Plan refuses a mutating call, so it cannot be talked
// around. Mode is app-wide and saved through settings.save, never per session.

export const MODES = ["build", "plan"];
export const PLAN_HINT = "PLAN — read-only";
const LABELS = { build: "Build", plan: "Plan" };

function el(tag, cls, text) {
	const node = document.createElement(tag);
	if (cls) node.className = cls;
	if (text != null) node.textContent = text;
	return node;
}

/** The stored mode, or build for a page that has not read settings yet. */
export function modeOf(settings) {
	return settings?.mode === "plan" ? "plan" : "build";
}

export function mount(foot, ctx) {
	const row = el("div", "composer-mode-row");
	const group = el("div", "composer-mode");
	group.setAttribute("role", "group");
	group.setAttribute("aria-label", "Composer mode");
	const hint = el("span", "composer-plan-hint", PLAN_HINT);
	hint.hidden = true;

	// Mirrors the last painted mode so a failed save can go back to what is on disk.
	let mode = modeOf(ctx.state?.get?.("settings"));
	const choices = MODES.map((id) => {
		const button = el("button", "composer-mode-btn", LABELS[id]);
		button.type = "button";
		button.setAttribute("aria-pressed", "false");
		button.addEventListener("click", () => choose(id));
		return { id, button };
	});
	group.append(...choices.map((choice) => choice.button));
	row.append(group, hint);
	if (typeof foot.insertBefore === "function") foot.insertBefore(row, foot.children?.[0] ?? null);
	else foot.append(row);

	function draw(next) {
		mode = next;
		for (const { id, button } of choices) {
			const on = id === mode;
			button.className = on ? "composer-mode-btn is-active" : "composer-mode-btn";
			button.setAttribute("aria-pressed", String(on));
		}
		hint.hidden = mode !== "plan";
		row.setAttribute("data-mode", mode);
	}

	function choose(next) {
		if (next === mode) return;
		const previous = mode;
		// Paint first: the click answers now, the save confirms it.
		draw(next);
		let answer;
		try {
			answer = ctx.command("settings.save", { mode: next });
		} catch {
			draw(previous);
			return;
		}
		Promise.resolve(answer)
			.then((saved) => {
				if (saved) draw(modeOf(saved));
			})
			.catch(() => draw(previous));
	}

	draw(mode);
	ctx.subscribe?.(() => draw(modeOf(ctx.state?.get?.("settings"))));
	return { row, group, hint, buttons: choices.map((choice) => choice.button), mode: () => mode, choose };
}
