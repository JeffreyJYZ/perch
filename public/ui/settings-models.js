// Model settings. The provider's own `model.list` answer is the only source of ids:
// a saved enabledModels array narrows the pickers, while null (or an old file with no
// key) leaves every model listed. A disabled id is never lost: it comes back as soon as
// its id is typed in the model filter.
const NO_LIST = "Could not save settings. Choose a model first.";
export const MODELS_EMPTY = "No models are enabled. Choose one with Choose… above, or type its id in Model id.";

export function mountModels(ctx) {
	const element = document.createElement("section");
	element.className = "field settings-models";
	element.id = "section-models";

	// The existing model field: a dropdown when the provider lists models, a free-text
	// id when it does not. Typing an id always remains a valid way to choose one.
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
	// The free-text id is an editable field, so it carries a visible label. The label
	// travels with it: the select is the same slot once the provider lists models.
	const modelId = document.createElement("label");
	modelId.className = "model-id";
	const modelIdLabel = document.createElement("span");
	modelIdLabel.className = "field-label";
	modelIdLabel.textContent = "Model id";
	modelId.append(modelIdLabel, modelInput);
	const pick = document.createElement("button");
	pick.type = "button";
	pick.className = "field-pick";
	pick.textContent = "Choose…";
	pick.setAttribute("aria-label", "Choose a model");
	pick.addEventListener("click", () => ctx.command("model.pick"));
	modelWrap.append(modelLabel, pick, modelSelect, modelId);

	const heading = document.createElement("h3");
	heading.className = "field-label";
	heading.textContent = "Enabled models";
	const filter = document.createElement("input");
	filter.type = "search";
	filter.className = "field-input";
	filter.setAttribute("aria-label", "Filter models");
	filter.placeholder = "Filter models";
	const list = document.createElement("div");
	list.className = "model-enabled-list";
	// An empty list states its case instead of leaving a void under the filter.
	const empty = document.createElement("p");
	empty.className = "settings-empty";
	empty.textContent = MODELS_EMPTY;
	element.append(modelWrap, heading, filter, list, empty);

	let base = null;
	let dirty = false;
	const overrides = new Map();
	const raw = () => ctx.state?.get?.("models") ?? ctx.state?.models;
	const models = () =>
		(Array.isArray(raw()) ? raw() : [])
			.map((model) => (typeof model === "string" ? { id: model } : model))
			.filter((model) => model && typeof model.id === "string");
	const normalize = (value) => {
		if (!Array.isArray(value)) return null;
		const out = [];
		for (const id of value) if (typeof id === "string" && id && !out.includes(id)) out.push(id);
		return out;
	};
	const on = (id) => (overrides.has(id) ? overrides.get(id) : base === null || base.includes(id));

	function drawRows() {
		const query = String(filter.value ?? "").trim().toLowerCase();
		const rows = [];
		for (const model of models()) {
			const id = model.id;
			if (!id.toLowerCase().includes(query)) continue;
			const row = document.createElement("label");
			row.className = "model-enabled-row";
			const box = document.createElement("input");
			box.type = "checkbox";
			box.checked = on(id);
			box.setAttribute("aria-label", `Enable ${id}`);
			box.addEventListener("change", () => {
				dirty = true;
				overrides.set(id, box.checked);
			});
			const text = document.createElement("span");
			text.textContent = model.name && model.name !== id ? `${id} — ${model.name}` : id;
			row.append(box, text);
			rows.push(row);
		}
		list.replaceChildren(...rows);
	}
	filter.addEventListener("input", drawRows);

	function fillSelect() {
		const shown = models().filter((model) => on(model.id));
		modelSelect.replaceChildren();
		for (const model of shown) {
			const option = document.createElement("option");
			option.value = model.id;
			option.textContent = model.name || model.id;
			modelSelect.append(option);
		}
		if (!shown.some((model) => model.id === modelSelect.value)) {
			modelSelect.value = shown[0]?.id ?? "";
		}
		modelSelect.hidden = shown.length === 0;
		modelId.hidden = shown.length > 0;
	}

	return {
		element,
		refusal: () => raw() === null || (dirty && !Array.isArray(raw())),
		readModel: () => String((modelSelect.hidden ? modelInput.value : modelSelect.value) ?? "").trim(),
		readEnabled() {
			if (!dirty) return base;
			const ids = base === null ? [] : [...base];
			for (const model of models()) if (model?.id && !ids.includes(model.id)) ids.push(model.id);
			const out = ids.filter(on);
			const all = models().length > 0 && models().every((model) => out.includes(model.id));
			return base === null && all ? null : out;
		},
		render(settings) {
			base = normalize(settings?.enabledModels);
			// With no ids there is nothing to filter: the field stays visible so it works
			// the moment a model exists, but it does not read as live over nothing.
			empty.hidden = models().length > 0;
			filter.disabled = models().length === 0;
			drawRows();
			fillSelect();
			const chosen = modelSelect.hidden ? null : modelSelect.value;
			if (chosen && document.activeElement !== modelSelect) modelSelect.value = settings?.model || chosen;
			if (document.activeElement !== modelInput) modelInput.value = settings?.model || "";
		},
	};
}

export { NO_LIST };
