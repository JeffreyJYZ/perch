// Model picker. The list is always the backend's own `model.list` answer, fetched
// on open; nothing is hardcoded here. A refusal is drawn in this dialog by the
// same quiet path every other panel uses, verbatim — never reworded to "no models".

export const EMPTY_LINE = "The provider lists no models for this key.";

export function mount(host, ctx) {
	const dialog = document.createElement("div");
	dialog.className = "pick-dialog";
	dialog.setAttribute("role", "dialog");
	dialog.setAttribute("aria-modal", "true");
	dialog.setAttribute("aria-label", "Choose a model");

	const input = document.createElement("input");
	input.type = "search";
	input.className = "pick-input";
	input.placeholder = "Filter provider/model ids";
	input.setAttribute("role", "combobox");
	input.setAttribute("aria-label", "Filter models");
	input.setAttribute("aria-autocomplete", "list");
	input.setAttribute("aria-expanded", "false");

	const list = document.createElement("div");
	list.className = "pick-list";
	list.id = "model-list";
	list.setAttribute("role", "listbox");
	list.setAttribute("aria-label", "Available models");
	input.setAttribute("aria-controls", list.id);

	const note = document.createElement("p");
	note.className = "pick-note";
	note.setAttribute("role", "status");
	note.hidden = true;

	dialog.append(input, list, note);
	host.append(dialog);
	host.hidden = true;

	let entries = [];
	let shown = [];
	let rowEls = [];
	let selected = 0;

	function say(sentence) {
		note.textContent = sentence ?? "";
		note.hidden = !sentence;
		note.className = sentence ? "pick-note pick-error" : "pick-note";
	}

	function mark() {
		rowEls.forEach((row, index) => {
			const on = index === selected;
			row.className = on ? "pick-row pick-model pick-active" : "pick-row pick-model";
			row.setAttribute("aria-selected", String(on));
		});
		input.setAttribute("aria-activedescendant", rowEls[selected]?.id ?? "");
	}

	function draw() {
		const query = input.value.toLowerCase();
		shown = entries.filter((entry) => entry.id.toLowerCase().includes(query));
		selected = 0;
		rowEls = [];
		const nodes = [];
		if (!entries.length) {
			const empty = document.createElement("div");
			empty.className = "pick-note";
			empty.textContent = EMPTY_LINE;
			nodes.push(empty);
		}
		shown.forEach((entry, index) => {
			const row = document.createElement("div");
			row.className = "pick-row pick-model";
			row.id = `model-row-${index}`;
			row.setAttribute("role", "option");
			row.setAttribute("aria-selected", "false");
			const id = document.createElement("span");
			id.textContent = entry.id;
			row.append(id);
			if (entry.current) {
				const current = document.createElement("span");
				current.className = "pick-current-label";
				current.textContent = "current";
				row.append(current);
			}
			row.addEventListener("click", () => {
				selected = index;
				mark();
				save();
			});
			rowEls.push(row);
			nodes.push(row);
		});
		list.replaceChildren(...nodes);
		mark();
	}

	async function load() {
		say("");
		const models = await ctx.invoke(
			"model.list",
			{},
			{ quiet: true, onFailure: (sentence) => say(sentence) },
		);
		if (models === undefined) return; // the refusal is already drawn above
		entries = Array.isArray(models)
			? models
					.filter((model) => model && typeof model.id === "string")
					.map((model) => ({ id: model.id, current: model.id === ctx.state.get("settings")?.model }))
			: [];
		draw();
	}

	function close() {
		if (host.hidden) return;
		host.hidden = true;
		input.setAttribute("aria-expanded", "false");
		input.value = "";
		document.getElementById("prompt")?.focus?.();
	}

	function save() {
		const id = shown[selected]?.id;
		if (!id) return;
		close();
		void ctx.command("settings.save", { model: id });
	}

	input.addEventListener("input", draw);
	input.addEventListener("keydown", (event) => {
		if (event.key === "ArrowDown" || event.key === "ArrowUp") {
			event.preventDefault?.();
			if (shown.length) {
				const step = event.key === "ArrowDown" ? 1 : -1;
				selected = (selected + step + shown.length) % shown.length;
				mark();
			}
		} else if (event.key === "Enter") {
			event.preventDefault?.();
			save();
		} else if (event.key === "Escape") {
			event.preventDefault?.();
			close();
		} else if (event.key === "Tab") {
			event.preventDefault?.();
			input.focus?.();
		}
	});

	function open() {
		input.value = "";
		host.hidden = false;
		input.setAttribute("aria-expanded", "true");
		input.focus?.();
		void load();
	}

	return { open, close, isOpen: () => !host.hidden, rows: () => rowEls.slice(), input };
}
