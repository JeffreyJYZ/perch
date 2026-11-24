// Build/Plan lives in the overflow menu now. This module owns the saved choice and
// paints a non-default mode once as a muted prefix inside the input line. The
// backend tool loop, not the control, refuses mutating calls in Plan.

export const MODES = ["build", "plan"];
export const PLAN_HINT = "PLAN — read-only";
const LABELS = { build: "Build", plan: "Plan" };

/** The stored mode, or build for a page that has not read settings yet. */
export function modeOf(settings) {
	return settings?.mode === "plan" ? "plan" : "build";
}

/**
 * `prefix` and `inputWrap` are the visual seam; no control is added to the bar.
 * `rows()` gives the overflow menu its two menu items without a second owner.
 */
export function mountMode(ctx, prefix, inputWrap) {
	let mode = modeOf(ctx.state?.get?.("settings"));

	function draw(next) {
		mode = next;
		if (prefix) {
			prefix.textContent = next === "build" ? "" : next;
			prefix.hidden = next === "build";
		}
		if (typeof inputWrap?.classList?.toggle === "function") {
			inputWrap.classList.toggle("has-prefix", next !== "build");
		}
	}

	function choose(next) {
		if (next === mode) return;
		const previous = mode;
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

	function rows() {
		return MODES.map((id) => ({
			id: `mode-${id}`,
			label: LABELS[id],
			detail: id === "plan" ? PLAN_HINT : "",
			pressed: () => mode === id,
			choose: () => choose(id),
		}));
	}

	draw(mode);
	ctx.subscribe?.(() => draw(modeOf(ctx.state?.get?.("settings"))));
	return { rows, mode: () => mode, choose, draw };
}
