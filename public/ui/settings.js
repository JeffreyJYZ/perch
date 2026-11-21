// Settings. The API key is write-only: show only whether one is stored, never its value.
import { mount as mountMcp } from "./mcp-pane.js";
import { mount as mountKeybinds } from "./keybinds-pane.js";
import { apply as applyTheme, DEFAULT_FONT, fontRefusal, FONT_MAX, FONT_MIN } from "./theme.js";
import { mount as mountConnect } from "./connect-pane.js";
import { serverField } from "./server-field.js";
import { mountProvider } from "./provider-pane.js";
import { mount as mountPermissions } from "./permissions-pane.js";
import { mount as mountAbout } from "./about-pane.js";
import { mountWebSearch } from "./web-search-field.js";

function msg(e) {
	if (e == null) return "request failed";
	return typeof e === "string" ? e : e.message || String(e);
}

export function mount(root, ctx) {
	const form = document.createElement("form");
	form.className = "settings";

	const provider = mountProvider(ctx, () => act({ apiKey: "" }, "Settings: clear key failed"));

	const modelWrap = document.createElement("div");
	modelWrap.className = "field";
	const modelLabel = document.createElement("label");
	modelLabel.className = "field-label";
	modelLabel.textContent = "Model";
	const modelSelect = document.createElement("select");
	modelSelect.className = "field-input";
	modelSelect.setAttribute("aria-label", "Model");
	const modelInput = document.createElement("input");
	modelInput.type = "text";
	modelInput.className = "field-input";
	modelInput.setAttribute("aria-label", "Model id");
	modelInput.placeholder = "provider/model";
	const pick = document.createElement("button");
	pick.type = "button";
	pick.className = "field-pick";
	pick.textContent = "Choose…";
	pick.setAttribute("aria-label", "Choose a model from the provider");
	pick.addEventListener("click", () => ctx.command("model.pick"));
	modelWrap.append(modelLabel, pick, modelSelect, modelInput);

	const themeWrap = document.createElement("div");
	themeWrap.className = "field";
	const themeLabel = document.createElement("label");
	themeLabel.className = "field-label";
	themeLabel.textContent = "Theme";
	const theme = document.createElement("select");
	theme.className = "field-input";
	theme.setAttribute("aria-label", "Theme");
	for (const value of ["dark", "light"]) {
		const option = document.createElement("option");
		option.value = value;
		option.textContent = value;
		theme.append(option);
	}
	themeWrap.append(themeLabel, theme);

	const server = serverField();
	mountConnect(ctx, server.wrap, server.input);

	const fontWrap = document.createElement("div");
	fontWrap.className = "field";
	const fontLabel = document.createElement("label");
	fontLabel.className = "field-label";
	fontLabel.textContent = "Font size";
	const font = document.createElement("input");
	font.type = "number";
	font.min = String(FONT_MIN);
	font.max = String(FONT_MAX);
	font.step = "1";
	font.className = "field-input";
	font.setAttribute("aria-label", `Font size (${FONT_MIN}–${FONT_MAX})`);
	const fontHint = document.createElement("p");
	fontHint.className = "field-hint";
	fontHint.setAttribute("aria-live", "polite");
	fontWrap.append(fontLabel, font, fontHint);

	const permissions = mountPermissions();
	const webSearch = mountWebSearch();

	const note = document.createElement("p");
	note.className = "control-note";
	note.setAttribute("aria-live", "polite");
	const save = document.createElement("button");
	save.type = "submit";
	save.textContent = "Save settings";

	const keys = mountKeybinds(ctx);
	keys.element.id = "section-keybinds";
	const about = mountAbout(ctx);
	form.append(provider.element, modelWrap, themeWrap, server.wrap, fontWrap, permissions.element, webSearch.element, keys.element, note, save);
	mountMcp(form, ctx);
	form.append(about.element); // About stays the last section in the pane.
	root.append(form);

	function fillModels() {
		const models = ctx.state.models || [];
		modelSelect.replaceChildren();
		for (const m of models) {
			const option = document.createElement("option");
			option.value = m.id;
			option.textContent = m.name || m.id;
			modelSelect.append(option);
		}
		modelSelect.hidden = models.length === 0;
		modelInput.hidden = models.length > 0;
	}

	function render() {
		const s = ctx.state.settings;
		if (!s) return;
		provider.render(s);
		fillModels();
		const chosen = modelSelect.hidden ? null : modelSelect.value;
		if (chosen && document.activeElement !== modelSelect) modelSelect.value = s.model || chosen;
		if (document.activeElement !== modelInput) modelInput.value = s.model || "";
		if (document.activeElement !== theme) theme.value = s.theme === "light" ? "light" : "dark";
		if (document.activeElement !== server.input) server.input.checked = s.server === true;
		const size = Number(s.fontSize);
		if (document.activeElement !== font) {
			font.value = String(Number.isFinite(size) && size > 0 ? size : DEFAULT_FONT);
		}
		permissions.render(s);
		webSearch.render(s);
		// A Help menu row parks a section on the state bus; scroll once, then clear it so
		// reopening the same section still scrolls.
		const section = ctx.state?.get?.("settingsSection");
		if (section) {
			document.getElementById?.(`section-${section}`)?.scrollIntoView?.({ block: "start" });
			ctx.state?.set?.("settingsSection", "");
		}
	}

	function act(patch, fail, after) {
		note.textContent = "";
		try {
			void Promise.resolve(ctx.command("settings.save", patch))
				.then(() => {
					if (after) after();
				})
				.catch((e) => {
					note.textContent = fail + " — " + msg(e);
				});
		} catch (e) {
			note.textContent = fail + " — " + msg(e);
		}
	}

	function submit(ev) {
		ev.preventDefault();
		const baseUrl = provider.baseUrl();
		if (!baseUrl) {
			note.textContent = "Base URL: enter a URL.";
			return;
		}
		const model = (modelSelect.hidden ? modelInput.value : modelSelect.value).trim();
		if (!model) {
			note.textContent = "Model: choose or type a model id.";
			return;
		}
		const rawFont = font.value.trim();
		fontHint.textContent = fontRefusal(rawFont);
		const patch = {
			baseUrl,
			model,
			theme: theme.value === "light" ? "light" : "dark",
			server: server.input.checked === true,
			fontSize: rawFont, // "" clears; the store clamps and notes an out-of-range value
			keybinds: keys.read(),
			permissions: permissions.read(),
			searchEndpoint: webSearch.read(), // "" clears; the store refuses a non-URL
			// Ride along so an unrelated pane save cannot reset the rail's view. An
			// absent value is omitted entirely: presence means apply in the store.
			...(["all", "recent", "unread"].includes(ctx.state?.settings?.sessionView)
				? { sessionView: ctx.state.settings.sessionView }
				: {}),
			...provider.takeKey(), // empty field means "leave the stored key alone"
		};
		act(patch, "Settings: save failed", () => {
			const saved = ctx.state.settings;
			if (saved) applyTheme(saved.theme, saved.fontSize);
		});
		note.textContent = note.textContent || "Settings: saved.";
	}

	form.addEventListener("submit", submit);
	ctx.subscribe(render);
	render();
}
