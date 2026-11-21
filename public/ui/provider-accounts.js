// Provider accounts: the select of stored providers plus Add / Remove. The secret is
// never read into this pane; only the active provider's key state is shown by provider-pane.
// Split from provider-pane.js to respect the 200-line cap.
const MAX = 20;

export function mountAccounts(ctx, status) {
	const element = document.createElement("div");
	element.className = "provider-accounts";

	const label = document.createElement("label");
	label.className = "field-label";
	label.textContent = "Provider";
	const select = document.createElement("select");
	select.className = "field-input provider-select";
	select.setAttribute("aria-label", "Provider");

	const add = document.createElement("button");
	add.type = "button";
	add.className = "provider-add";
	add.textContent = "Add";
	add.setAttribute("aria-label", "Add provider");
	const remove = document.createElement("button");
	remove.type = "button";
	remove.className = "provider-remove";
	remove.textContent = "Remove";
	remove.setAttribute("aria-label", "Remove provider");

	// Add asks inline for a name and URL; no native prompt, so tests can drive it.
	const form = document.createElement("div");
	form.className = "provider-add-form";
	form.hidden = true;
	const name = document.createElement("input");
	name.type = "text";
	name.className = "field-input";
	name.placeholder = "Provider name";
	name.setAttribute("aria-label", "New provider name");
	const url = document.createElement("input");
	url.type = "text";
	url.className = "field-input";
	url.placeholder = "https://provider.example/v1";
	url.setAttribute("aria-label", "New provider base URL");
	const confirm = document.createElement("button");
	confirm.type = "button";
	confirm.className = "provider-confirm";
	confirm.textContent = "Save provider";
	confirm.setAttribute("aria-label", "Save new provider");
	const cancel = document.createElement("button");
	cancel.type = "button";
	cancel.className = "provider-cancel";
	cancel.textContent = "Cancel";
	cancel.setAttribute("aria-label", "Cancel new provider");
	form.append(name, url, confirm, cancel);

	let providers = [];
	let active = "";

	function save(patch, fail) {
		try {
			void Promise.resolve(ctx.command("settings.save", patch)).catch((e) => {
				status(`${fail} — ${e?.message || String(e)}`);
			});
		} catch (e) {
			status(`${fail} — ${e?.message || String(e)}`);
		}
	}

	select.addEventListener("change", () => {
		if (!select.value || select.value === active) return;
		save({ activeProvider: select.value }, "Provider: switch failed");
	});
	add.addEventListener("click", () => {
		form.hidden = false;
		name.value = "";
		url.value = "";
		name.focus();
	});
	cancel.addEventListener("click", () => { form.hidden = true; });
	confirm.addEventListener("click", () => {
		const chosen = name.value.trim();
		const base = url.value.trim();
		if (!chosen || !base) {
			status("Provider: enter a name and a base URL.");
			return;
		}
		if (providers.length >= MAX) {
			status(`Provider: at most ${MAX} providers.`);
			return;
		}
		save({ providers: [...providers, { name: chosen, baseUrl: base }], activeProvider: chosen }, "Provider: add failed");
		form.hidden = true;
	});
	remove.addEventListener("click", () => {
		if (!active) return;
		if (providers.length <= 1) {
			status("Provider: cannot remove the last one.");
			return;
		}
		const next = providers.filter((p) => p.name !== active);
		save({ providers: next, activeProvider: next[0].name }, "Provider: remove failed");
	});

	element.append(label, select, add, remove, form);
	return {
		element,
		render(s) {
			providers = Array.isArray(s.providers) && s.providers.length
				? s.providers
				: [{ name: "Default", baseUrl: s.baseUrl || "" }];
			active = typeof s.activeProvider === "string" && providers.some((p) => p.name === s.activeProvider)
				? s.activeProvider
				: providers[0].name;
			select.replaceChildren(...providers.map((p) => {
				const option = document.createElement("option");
				option.value = p.name;
				option.textContent = p.name;
				return option;
			}));
			select.value = active;
			remove.disabled = providers.length <= 1;
		},
	};
}
