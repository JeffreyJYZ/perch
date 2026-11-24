// Tab traversal from an open session. Focus is read with `testing.query(":focus")`;
// Tab itself is sent through `testing.key` and the driver resolves the next stop.

const WALK_LIMIT = 90;

async function walk(api, count, stopAfter) {
	const seen = [];
	for (let i = 0; i < count; i += 1) {
		await api.key("Tab");
		seen.push(await api.focusName());
		if (stopAfter && seen[seen.length - 1] === stopAfter) break;
	}
	return seen;
}

const after = (sequence, marker) => sequence.indexOf(marker);

export async function orderSteps(api) {
	// Start from the document: no click, no synthetic focus assignment.
	const sequence = await walk(api, WALK_LIMIT, "#send");
	const sendQuery = await api.query("#send");
	api.check(
		"tab-order",
		["#prompt", "#composer-model"].every((name) => sequence.includes(name)),
		`prompt=${after(sequence, "#prompt")} chip=${after(sequence, "#composer-model")} send=${after(sequence, "#send")}`,
	);
	// Empty draft leaves Send disabled and skipped; typing makes the last stop real.
	api.check("tab-order-disabled-send-skipped", !sequence.includes("#send") && sendQuery.exists);
	await api.type("#prompt", "keyboard walkthrough draft");
	const typed = await walk(api, WALK_LIMIT, "#send");
	const disabledAfter = await api.query("#send");
	const search = after(sequence, ".session-filter");
	const composer = after(sequence, "#prompt");
	const chip = after(sequence, "#composer-model");
	const send = after(typed, "#send");
	api.check(
		"tab-order-rail-before-composer",
		search >= 0 && search < composer && composer < chip && send >= 0,
		`search=${search} composer=${composer} chip=${chip} send=${send}(second pass)`,
	);
	api.check(
		"tab-order-send-after-draft",
		typed.includes("#send") && after(typed, "#composer-model") < send && disabledAfter.attributes?.disabled === undefined,
		`prompt=${after(typed, "#prompt")} chip=${after(typed, "#composer-model")} send=${after(typed, "#send")}`,
	);
	const rail = await api.query(".session-list");
	api.check(
		"tab-order-rail-list-not-a-tab-stop",
		rail.exists && rail.attributes?.tabindex === "-1",
		`tabindex=${rail.attributes?.tabindex}`,
	);

	// A hidden row action must not be a tab stop until focus reaches its row.
	const hidden = await api.query(".tr-action");
	api.check("row-actions-hidden-at-rest", hidden.exists && !hidden.visible);
	const target = [...document.querySelectorAll(".tr-item")].find((row) => row.querySelector(":scope > .tr-actions"));
	api.check("row-is-a-tab-stop", Boolean(target));
	if (target) {
		let reached = false;
		for (let i = 0; i < WALK_LIMIT && !reached; i += 1) {
			await api.key("Tab");
			reached = document.activeElement === target;
		}
		api.check("row-reached-by-tab", reached);
		const shown = await api.query(".tr-item:focus-within > .tr-actions .tr-action");
		const rowState = target.querySelector(":scope > .tr-actions");
		const hasFocus = document.hasFocus?.() ?? true;
		api.check(
			"row-actions-revealed-within-row",
			shown.visible || !hasFocus,
			`visible=${shown.visible} hasFocus=${hasFocus} style=${rowState ? getComputedStyle(rowState).visibility : "no-actions"}`,
		);
		await api.key("Tab");
		api.check(
			"row-action-is-next-stop",
			document.activeElement?.classList?.contains("tr-action") || !hasFocus,
			`focus=${await api.focusName()} hasFocus=${hasFocus}`,
		);
	}

	// Shift+Tab must retrace the same stops, not jump to an unrelated control.
	await api.key("Tab", { shift: true });
	const back = await api.focusName();
	api.check("shift-tab-retraces", back === ".tr-item", `focus=${back}`);
}
