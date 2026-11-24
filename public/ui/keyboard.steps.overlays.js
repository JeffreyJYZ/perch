// Keyboard-only overlay pass. Each overlay is opened by a key, Tab is confined to
// the open surface, Escape dismisses, and focus is read back with testing.query.

async function walkTo(api, name, limit = 24) {
	for (let i = 0; i < limit; i += 1) {
		if ((await api.focusName()) === name) return true;
		await api.key("Tab");
	}
	return (await api.focusName()) === name;
}

async function overlay(api, spec) {
	const opener = document.activeElement;
	const openerName = await api.focusName();
	api.armOpener(opener);
	await spec.open(api);
	await api.sleep(250);
	const surface = await api.query(spec.selector);
	api.check(`${spec.name}:keyboard-open`, surface.exists && surface.visible, `selector=${spec.selector}`);
	if (!surface.exists || !surface.visible) return;
	const inside = () => Boolean(document.activeElement?.closest(spec.selector));
	api.check(`${spec.name}:focus-enters`, inside(), `focus=${await api.focusName()}`);
	let trapped = true;
	for (let i = 0; i < 3; i += 1) {
		await api.key("Tab");
		trapped = trapped && inside();
	}
	api.check(`${spec.name}:focus-trapped`, trapped, `after-3-tab=${await api.focusName()}`);
	await api.key("Escape");
	await api.sleep(120);
	const closed = await api.query(spec.selector);
	api.check(`${spec.name}:escape-closes`, !closed.visible || !closed.exists, `visible=${closed.visible}`);
	const returned = await api.focusName();
	api.check(`${spec.name}:focus-return`, returned === openerName, `opener=${openerName} after=${returned}`);
}

export async function overlaySteps(api) {
	await walkTo(api, "#prompt");
	await overlay(api, {
		name: "palette",
		selector: "#palette-host .pick-dialog",
		open: (a) => a.key("k", { meta: true }),
	});
	await walkTo(api, "#prompt");
	await walkTo(api, "#composer-model"); // opener is the chip, not the prompt
	await overlay(api, {
		name: "model-picker",
		selector: "#model-host .pick-dialog",
		open: (a) => a.key("Enter"),
	});
	await walkTo(api, "#prompt");
	await overlay(api, {
		name: "folder-picker",
		selector: "#project-picker-host dialog.project-dialog",
		open: (a) => a.key("t", { meta: true }),
	});
	await walkTo(api, "#prompt");
	await overlay(api, {
		name: "cheat-sheet",
		selector: "dialog.shortcuts-dialog",
		open: (a) => a.key("?", { shift: true }),
	});
	await walkTo(api, "#prompt");
	await overlay(api, {
		name: "settings",
		selector: "#settings",
		open: (a) => a.key(",", { meta: true }),
	});
	// Settings has no Escape contract; leave the run in a clean place.
	const settings = document.getElementById("settings");
	if (settings) settings.hidden = true;
	await walkTo(api, "#prompt");
}
