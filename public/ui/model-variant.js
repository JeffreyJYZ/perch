// Reasoning effort row for the model picker. Three buttons state the choice and save it
// through settings.save; absent is today's request body, and only an OpenRouter host ever
// receives `reasoning.effort`. Kept apart from model-picker.js so both stay under the cap.

export const VARIANTS = ["low", "medium", "high"];
export const VARIANT_LABEL = "Reasoning effort";

/** The stored variant, or null when none is chosen. */
export function variantOf(settings) {
	return VARIANTS.includes(settings?.variant) ? settings.variant : null;
}

/** The cells a current model row carries: the chosen effort, then the current marker. */
export function currentLabels(effort) {
	const cells = effort ? [el("span", "pick-variant-label", effort.toUpperCase())] : [];
	return [...cells, el("span", "pick-current-label", "current")];
}

function el(tag, cls, text) {
	const node = document.createElement(tag);
	if (cls) node.className = cls;
	if (text !== undefined) node.textContent = text;
	return node;
}

export function mountVariant(ctx, onChange, onTabBack) {
	const row = el("div", "pick-variant");
	row.setAttribute("role", "group");
	row.setAttribute("aria-label", VARIANT_LABEL);
	row.append(el("span", "pick-variant-caption", "Reasoning"));
	let current = variantOf(ctx.state?.get?.("settings"));
	// The value this row saved. `state.settings` is seeded at boot and lags a save, so a
	// reopen before the next settings read must not paint the old choice as current.
	let saved = null;
	const choices = VARIANTS.map((id) => {
		const label = id.charAt(0).toUpperCase() + id.slice(1);
		const button = el("button", "pick-variant-btn", label);
		button.type = "button";
		button.setAttribute("aria-pressed", "false");
		button.addEventListener("click", () => choose(id));
		button.addEventListener("keydown", onKey);
		return { id, button };
	});
	row.append(...choices.map((choice) => choice.button));

	function draw(next) {
		current = next;
		// With nothing saved the control still rests on one segment; the middle is the
		// provider default and the stored value (null) stays what the request carries.
		const shown = current ?? "medium";
		for (const { id, button } of choices) {
			const on = id === shown;
			button.className = on ? "pick-variant-btn is-active" : "pick-variant-btn";
			button.setAttribute("aria-pressed", String(on));
			// A roving tab stop keeps the group one stop in the tab order.
			button.tabIndex = on ? 0 : -1;
		}
		row.setAttribute("data-variant", current ?? "");
	}
	// The click answers now and the save confirms it; a refusal goes back to the stored state.
	function choose(next) {
		const previous = current;
		const previousSaved = saved;
		saved = next;
		draw(next);
		onChange?.(next);
		let answer;
		try {
			answer = ctx.command("settings.save", { variant: next });
		} catch {
			saved = previousSaved;
			draw(previous);
			onChange?.(previous);
			return;
		}
		Promise.resolve(answer)
			.then((view) => {
				if (view) draw(variantOf(view));
			})
			.catch(() => {
				saved = previousSaved;
				draw(previous);
				onChange?.(previous);
			});
	}
	// Arrows move focus inside the group, Tab leaves for the filter, and Enter or Space is the choice.
	function onKey(event) {
		if (event.key === "Tab") {
			event.preventDefault?.();
			onTabBack?.();
			return;
		}
		if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
		event.preventDefault?.();
		const at = Math.max(choices.findIndex(({ id }) => id === current), 0);
		const step = event.key === "ArrowRight" ? 1 : -1;
		const id = VARIANTS[(at + step + VARIANTS.length) % VARIANTS.length];
		choices.find((choice) => choice.id === id)?.button.focus?.();
	}
	function focus() {
		const choice = choices.find(({ id }) => id === current) ?? choices[0];
		choice?.button.focus?.();
	}
	/** A settings save elsewhere can change the variant; the picker re-reads on open. */
	function refresh() {
		draw(variantOf(ctx.state?.get?.("settings")) ?? saved);
	}

	draw(current);
	return {
		row,
		buttons: choices.map((choice) => choice.button),
		variant: () => current,
		draw,
		choose,
		focus,
		refresh,
	};
}
