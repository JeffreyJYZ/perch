// Settings. The API key is write-only: show only whether one is stored, never its value.
import { mount as mountMcp } from "./mcp-pane.js";
import { mount as mountKeybinds } from "./keybinds-pane.js";
import { apply as applyTheme, fontRefusal, FONT_MAX, FONT_MIN } from "./theme.js";
import { serverField } from "./server-field.js";

function msg(e) {
	if (e == null) return "request failed";
	return typeof e === "string" ? e : e.message || String(e);
}

function field(text, placeholder, aria) {
	const wrap = document.createElement("div");
	wrap.className = "field";
	const label = document.createElement("label");
	label.className = "field-label";
	label.textContent = text;
	const input = document.createElement("input");
	input.type = "text";
	input.className = "field-input";
	input.placeholder = placeholder || "";
	input.setAttribute("aria-label", aria || text);
	wrap.append(label, input);
	return { wrap, input };
}

export function mount(root, ctx) {
	const form = document.createElement("form");
	form.className = "settings";
	const title = document.createElement("h2");
	title.className = "label";
	title.textContent = "Settings";

	const base = field("Base URL", "https://provider.example/v1", "Base URL");
	const baseHint = document.createElement("p");
	baseHint.className = "field-hint";
	baseHint.textContent = "Provider endpoint, without a trailing slash.";
	base.wrap.append(baseHint);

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

	const keyWrap = document.createElement("div");
	keyWrap.className = "field";
	const keyLabel = document.createElement("label");
	keyLabel.className = "field-label";
	keyLabel.textContent = "API key";
	const key = document.createElement("input");
	key.type = "password";
	key.className = "field-input";
	key.autocomplete = "off";
	key.placeholder = "Paste a new key to replace the stored one";
	key.setAttribute("aria-label", "API key (write only)");
	const keyState = document.createElement("p");
	keyState.className = "field-hint";
	keyWrap.append(keyLabel, key, keyState);
	const note = document.createElement("p");
	note.className = "control-note";
	note.setAttribute("aria-live", "polite");
	const save = document.createElement("button");
	save.type = "submit";
	save.textContent = "Save settings";

	const keys = mountKeybinds(ctx);
	form.append(title, base.wrap, modelWrap, themeWrap, server.wrap, fontWrap, keyWrap, keys.element, note, save);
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
		if (document.activeElement !== base.input) base.input.value = s.baseUrl || "";
		fillModels();
		const chosen = modelSelect.hidden ? null : modelSelect.value;
		if (chosen && document.activeElement !== modelSelect) modelSelect.value = s.model || chosen;
		if (document.activeElement !== modelInput) modelInput.value = s.model || "";
		if (document.activeElement !== theme) theme.value = s.theme === "light" ? "light" : "dark";
		if (document.activeElement !== server.input) server.input.checked = s.server === true;
		if (document.activeElement !== font) font.value = s.fontSize == null ? "" : String(s.fontSize);
		keyState.textContent = s.keyStored
			? "API key: a key is stored. The value is never shown; paste a new one to replace it."
			: "API key: none stored. Paste a key and save to add one.";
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
		const baseUrl = base.input.value.trim();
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
		};
		if (key.value) patch.apiKey = key.value;
		act(patch, "Settings: save failed", () => {
			const saved = ctx.state.settings;
			if (saved) applyTheme(saved.theme, saved.fontSize);
		});
		key.value = ""; // never keep the secret in the field
		note.textContent = note.textContent || "Settings: saved.";
	}

	form.addEventListener("submit", submit);
	ctx.subscribe(render);
	render();
	mountMcp(form, ctx);
}
