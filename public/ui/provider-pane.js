// Provider connection controls: base URL presets, a saved-settings check, and a
// write-only API key. Split from settings.js to respect the 200-line cap.
const PRESETS = [
	{ label: "OpenRouter", url: "https://openrouter.ai/api/v1" },
	{ label: "OpenAI", url: "https://api.openai.com/v1" },
	{ label: "Local", url: "http://127.0.0.1:11434/v1" },
];

export function mountProvider(ctx, onClear) {
	const element = document.createElement("div");
	element.className = "provider-pane";

	const baseLabel = document.createElement("label");
	baseLabel.className = "field-label";
	baseLabel.textContent = "Base URL";
	const base = document.createElement("input");
	base.type = "text";
	base.className = "field-input";
	base.placeholder = "https://provider.example/v1";
	base.setAttribute("aria-label", "Base URL");

	const presets = document.createElement("div");
	presets.className = "field-presets";
	presets.setAttribute("role", "group");
	presets.setAttribute("aria-label", "Base URL presets");
	for (const preset of PRESETS) {
		const chip = document.createElement("button");
		chip.type = "button";
		chip.className = "preset-chip";
		chip.textContent = preset.label;
		chip.setAttribute("aria-label", `${preset.label} base URL`);
		// A chip fills the field; only Save settings persists it.
		chip.addEventListener("click", () => {
			base.value = preset.url;
		});
		presets.append(chip);
	}

	const baseHint = document.createElement("p");
	baseHint.className = "field-hint";
	baseHint.textContent = "Provider endpoint, without a trailing slash.";

	const checkRow = document.createElement("div");
	checkRow.className = "field-check-row";
	const check = document.createElement("button");
	check.type = "button";
	check.className = "field-check";
	check.textContent = "Check";
	check.setAttribute("aria-label", "Check provider connection with saved settings");
	const status = document.createElement("p");
	status.className = "check-line";
	status.setAttribute("role", "status");
	status.setAttribute("aria-live", "polite");
	checkRow.append(check, status);

	const keyLabel = document.createElement("label");
	keyLabel.className = "field-label";
	keyLabel.textContent = "API key";
	const key = document.createElement("input");
	key.type = "password";
	key.className = "field-input";
	key.autocomplete = "off";
	key.setAttribute("aria-label", "API key (write only)");
	const clearKey = document.createElement("button");
	clearKey.type = "button";
	clearKey.className = "field-clear-key";
	clearKey.textContent = "Clear key";
	clearKey.setAttribute("aria-label", "Clear stored API key");
	const keyState = document.createElement("p");
	keyState.className = "field-hint";

	let armed = false;
	function resetClear() {
		armed = false;
		clearKey.textContent = "Clear key";
	}
	clearKey.addEventListener("click", () => {
		if (!armed) {
			armed = true;
			clearKey.textContent = "Press again to clear";
			return;
		}
		resetClear();
		onClear();
	});

	let checking = false;
	async function runCheck() {
		if (checking) return;
		checking = true;
		check.disabled = true;
		check.textContent = "Checking…";
		status.textContent = "";
		try {
			// The backend reads the saved settings; quiet keeps a refusal out of
			// the transcript and the banner. It lands only on this pane line.
			const models = await ctx.invoke(
				"model.list",
				{},
				{ quiet: true, onFailure: (sentence) => { status.textContent = sentence; } },
			);
			if (models === undefined) return;
			const count = Array.isArray(models) ? models.length : 0;
			status.textContent = `${count} models available.`;
		} finally {
			checking = false;
			check.disabled = false;
			check.textContent = "Check";
		}
	}
	check.addEventListener("click", () => void runCheck());

	element.append(baseLabel, base, presets, baseHint, checkRow, keyLabel, key, clearKey, keyState);

	return {
		element,
		baseUrl: () => base.value.trim(),
		// Reading the key empties the field: the secret is never kept in the DOM.
		takeKey() {
			const value = key.value;
			key.value = "";
			resetClear();
			return value ? { apiKey: value } : {};
		},
		render(s) {
			if (document.activeElement !== base) base.value = s.baseUrl || "";
			key.placeholder = s.keyStored ? "Key stored" : "Paste a new key and save to add one.";
			keyState.textContent = s.keyStored
				? "API key: a key is stored. The value is never shown; paste a new one to replace it."
				: "API key: none stored. Paste a key and save to add one.";
		},
	};
}
