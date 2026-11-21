// Model listing needs a stored key. The Choose shortcut lives in the settings pane,
// so guard it there: an absent key becomes one instruction line and a focus move,
// never a raw `provider key is not set` refusal from the backend.
export const NEED_KEY = "Paste a key and press Save key before choosing a model.";
export const KEY_SAVED = "Key stored. Choose a model.";
export const HINT_ID = "choose-key-hint";

const PICK_LABEL = "Choose a model from the provider";
const KEY_LABEL = "API key (write only)";

function byLabel(node, label) {
	if (node?.getAttribute?.("aria-label") === label) return node;
	for (const child of node?.children ?? []) {
		const hit = byLabel(child, label);
		if (hit) return hit;
	}
	return null;
}

export function createKeyGuard(ctx) {
	let keyStored = ctx.state?.settings?.keyStored === true;
	let pick = null;
	let key = null;
	let note = null;

	// The description is announced when the button takes focus. It stays out of the
	// reading flow (visually hidden) so pressing Choose draws exactly one pane line.
	function describe() {
		if (!pick) return;
		if (keyStored) pick.removeAttribute("aria-describedby");
		else pick.setAttribute("aria-describedby", HINT_ID);
	}
	function ready() {
		return keyStored || Boolean(key?.value);
	}

	const providerCtx = {
		...ctx,
		command(name, payload) {
			const result = ctx.command(name, payload);
			// Only a key-bearing save flips the guard. Clearing a key sends apiKey: "".
			if (name === "settings.save" && typeof payload?.apiKey === "string" && payload.apiKey) {
				void Promise.resolve(result)
					.then(() => {
						keyStored = true;
						if (ctx.state?.settings && typeof ctx.state.settings === "object") {
							ctx.state.settings.keyStored = true;
						}
						if (note) note.textContent = KEY_SAVED;
						describe();
					})
					.catch(() => {});
			}
			return result;
		},
	};
	const modelsCtx = {
		...ctx,
		command(name, payload) {
			if (name === "model.pick" && !ready()) {
				key?.focus?.();
				if (note) note.textContent = NEED_KEY;
				return Promise.resolve();
			}
			return ctx.command(name, payload);
		},
	};

	return {
		providerCtx,
		modelsCtx,
		attach(form, paneNote) {
			note = paneNote;
			pick = byLabel(form, PICK_LABEL);
			key = byLabel(form, KEY_LABEL);
			const hint = document.createElement("p");
			hint.className = "visually-hidden";
			hint.setAttribute("id", HINT_ID);
			hint.textContent = NEED_KEY;
			// Keep About the last section: the hint rides inside the Model row.
			(pick?.parentNode ?? pick?.parent ?? form).append(hint);
			// The picker is mounted after Settings; it reaches this same pane line on refusal.
			ctx.settingsNote = (sentence) => {
				if (note) note.textContent = sentence;
			};
			describe();
		},
		render(settings) {
			if (settings && typeof settings.keyStored === "boolean") keyStored = settings.keyStored;
			describe();
		},
	};
}
