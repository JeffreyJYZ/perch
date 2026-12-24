// List navigation pass: arrows, Home/End, Enter and type-to-filter, all through
// the testing bridge. Selection is read from aria-selected in the live DOM.

const selected = (list) => document.querySelector(`${list} [aria-selected="true"]`)?.id ?? "none";

async function openPalette(api) {
	if ((await api.focusName()) !== "#prompt") {
		for (let i = 0; i < 24 && (await api.focusName()) !== "#prompt"; i += 1) await api.key("Tab");
	}
	await api.key("k", { meta: true });
	await api.sleep(200);
}

export async function listSteps(api) {
	await openPalette(api);
	const first = selected("#palette-list");
	await api.key("ArrowDown");
	const down = selected("#palette-list");
	api.check("palette:arrow-down", down !== first && down !== "none", `${first} -> ${down}`);
	await api.key("ArrowUp");
	api.check("palette:arrow-up", selected("#palette-list") === first);
	await api.key("End");
	api.check("palette:end-selects-last", selected("#palette-list") !== first, `end=${selected("#palette-list")}`);
	await api.key("Home");
	api.check("palette:home-selects-first", selected("#palette-list") === first, `home=${selected("#palette-list")}`);
	await api.type("#palette-host .pick-input", "digest");
	await api.sleep(250);
	const rows = document.querySelectorAll("#palette-list .pick-row").length;
	api.check("palette:typing-filters", rows > 0 && rows < 20, `rows=${rows}`);
	await api.key("Enter");
	await api.sleep(200);
	api.check("palette:enter-activates", !document.querySelector("#palette-host .pick-dialog")?.isConnected || document.getElementById("palette-host").hidden);
	await api.key("Escape");
	await api.sleep(120);
	for (const dialog of document.querySelectorAll("dialog[open]")) dialog.close();
	await api.click("#prompt"); // focus setup after a native dialog closes

	// Model list: same four primitives, read from the real picker rows.
	await api.key("k", { meta: true });
	await api.sleep(200);
	await api.type("#palette-host .pick-input", "Model");
	await api.sleep(200);
	const beforeOpen = await api.focusName();
	await api.key("Enter");
	await api.sleep(350);
	const picker = await api.query("#model-host .pick-dialog");
	api.check(
		"model:keyboard-open",
		picker.exists && picker.visible,
		`opener=${beforeOpen} focus=${await api.focusName()}`,
	);
	await api.type("#model-host .pick-input", ""); // testing.type focuses the field
	const before = selected("#model-list");
	await api.key("ArrowDown");
	api.check(
		"model:arrow-down",
		selected("#model-list") !== before,
		`${before} -> ${selected("#model-list")} rows=${document.querySelectorAll("#model-list .pick-model").length} focus=${await api.focusName()}`,
	);
	await api.type("#model-host .pick-input", "zzz-no-match");
	await api.sleep(150);
	api.check("model:typing-filters", document.querySelectorAll("#model-list .pick-model").length === 0);
	await api.key("Escape");
	await api.sleep(120);
}
