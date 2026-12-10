// Provider connection controls: accounts, a catalogue row, base URL, a saved-settings
// check, and a write-only API key. Split from settings.js to respect the 200-line cap.
import { PROVIDER_CATALOG, presetUrl } from "./provider-catalog.js";
import { mountAccounts } from "./provider-accounts.js";

function msg(e) {
	if (e == null) return "request failed";
	return typeof e === "string" ? e : e.message || String(e);
}

export function mountProvider(ctx, onClear) {
	const element = document.createElement("div");
	element.className = "provider-pane";
	element.id = "section-provider";

	const baseLabel = document.createElement("label");
	baseLabel.className = "field-label";
	baseLabel.textContent = "Base URL";
	const base = document.createElement("input");
	base.type = "text";
	base.className = "field-input";
	base.placeholder = "https://provider.example/v1";
	base.setAttribute("aria-label", "Base URL");

	// Five shortcuts that write the Base URL field, never a selector: nothing here is
	// chosen, nothing is saved, and the chips keep a dashed edge so they cannot read as
	// the selected one of a set. The provider select above owns the choice.
	const presets = document.createElement("div");
	presets.className = "field-presets";
	presets.setAttribute("role", "group");
	presets.setAttribute("aria-label", "Fill base URL from a provider");
	const presetNote = document.createElement("p");
	presetNote.className = "field-hint preset-note";
	presetNote.setAttribute("role", "status");
	presetNote.setAttribute("aria-live", "polite");
	for (const preset of PROVIDER_CATALOG) {
		const chip = document.createElement("button");
		chip.type = "button";
		chip.className = "preset-chip";
		chip.textContent = preset.label;
		// The accessible name carries the verb, so the button says what it does.
		const url = presetUrl(preset.label);
		chip.setAttribute("aria-label", url === null ? "Type a custom base URL" : `Fill base URL with ${preset.label}`);
		// A chip only fills the field; only Save settings persists it. The key is
		// never touched here, and Custom just focuses the field, changing nothing.
		chip.addEventListener("click", () => {
			if (url === null) {
				base.focus();
				presetNote.textContent = "Type your own endpoint in the Base URL field.";
				return;
			}
			base.value = url;
			presetNote.textContent = `Filled with ${preset.label}. Choose Save settings to keep it.`;
		});
		presets.append(chip);
	}

	const baseHint = document.createElement("p");
	baseHint.className = "field-hint";
	baseHint.textContent = "The active provider's endpoint, without a trailing slash.";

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

	// The selector and Add / Remove act on the active provider only; the key is never read here.
	const accounts = mountAccounts(ctx, (text) => { status.textContent = text; });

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
	clearKey.textContent = "Clear API key";
	clearKey.setAttribute("aria-label", "Clear stored API key");
	const saveKey = document.createElement("button");
	saveKey.type = "button";
	// Same class as Clear key: both actions share one bordered control size.
	saveKey.className = "field-clear-key field-save-key";
	saveKey.textContent = "Save API key";
	saveKey.setAttribute("aria-label", "Save API key");
	const keyState = document.createElement("p");
	keyState.className = "field-hint";
	keyState.setAttribute("role", "status");
	keyState.setAttribute("aria-live", "polite");

	let armed = false;
	function resetClear() {
		armed = false;
		clearKey.textContent = "Clear API key";
	}
	// Reading the key empties the field: the secret is never kept in the DOM.
	function takeKey() {
		const value = key.value;
		key.value = "";
		resetClear();
		return value ? { apiKey: value } : {};
	}
	saveKey.addEventListener("click", () => {
		const patch = { baseUrl: base.value.trim(), ...takeKey() };
		if (!("apiKey" in patch)) {
			keyState.textContent = "Enter an API key, then choose Save API key.";
			return;
		}
		try {
			void Promise.resolve(ctx.command("settings.save", patch))
				.then(() => { keyState.textContent = "API key saved."; })
				.catch((e) => { keyState.textContent = `Could not save the API key. ${msg(e)}`; });
		} catch (e) {
			keyState.textContent = `Could not save the API key. ${msg(e)}`;
		}
	});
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

	// Accounts sit above the catalogue row, which fills the active provider's base URL field.
	element.append(accounts.element, presets, presetNote, baseLabel, base, baseHint, checkRow, keyLabel, key, clearKey, saveKey, keyState);

	return {
		element,
		baseUrl: () => base.value.trim(),
		takeKey,
		render(s) {
			accounts.render(s);
			if (document.activeElement !== base) {
				base.value = s.baseUrl || "";
				// The field is back on the saved value, so a fill notice no longer holds.
				presetNote.textContent = "";
			}
			// Condition in the helper, action in the placeholder: one instruction, not two.
			key.placeholder = s.keyStored ? "API key stored" : "Paste a new API key and save.";
			keyState.textContent = s.keyStored
				? "API key stored. The value is never shown; paste a new one to replace it."
				: "No API key stored.";
		},
	};
}
