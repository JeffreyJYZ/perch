// Appearance — accent. Five swatches plus "system default", all painted by tokens.
// One JSON key (`settings.save { accent }`), one root attribute (`data-accent`),
// and the same value re-applied on every settings render, including after reload.

export const ACCENT_CHOICES = [
	{ value: "system", label: "System default" },
	{ value: "indigo", label: "Indigo" },
	{ value: "teal", label: "Teal" },
	{ value: "amber", label: "Amber" },
	{ value: "green", label: "Green" },
	{ value: "violet", label: "Violet" },
];

const SHEET = "/ui/settings-appearance.css";
const normalize = (value) =>
	ACCENT_CHOICES.some((choice) => choice.value === value) ? value : "system";

function message(error) {
	return error == null ? "could not save" : typeof error === "string" ? error : error.message || String(error);
}

/** Delete the attribute for "system": the token layer's green default then applies. */
export function applyAccent(value) {
	const root = globalThis.document?.documentElement;
	if (!root?.dataset) return;
	const wanted = normalize(value);
	if (wanted === "system") delete root.dataset.accent;
	else root.dataset.accent = wanted;
}

function ensureSheet() {
	const head = globalThis.document?.head;
	if (!head || !globalThis.document?.createElement) return;
	// head.children is a live HTMLCollection in a document, not an Array: it has no `some`.
	if (Array.from(head.children ?? []).some((node) => node.href === SHEET)) return;
	const link = globalThis.document.createElement("link");
	link.rel = "stylesheet";
	link.href = SHEET;
	head.append(link);
}

export function mountAccentPicker(ctx) {
	ensureSheet();
	const section = document.createElement("div");
	section.className = "field settings-appearance-accent";
	section.id = "section-appearance-accent";
	const heading = document.createElement("h4");
	heading.className = "label";
	heading.textContent = "Accent";
	const group = document.createElement("div");
	group.className = "appearance-accent-swatches";
	group.setAttribute("role", "radiogroup");
	group.setAttribute("aria-label", "Accent");
	const note = document.createElement("p");
	note.className = "control-note";
	note.setAttribute("aria-live", "polite");
	section.append(heading, group, note);

	let current = normalize(ctx.state?.settings?.accent ?? ctx.state?.get?.("settings")?.accent);
	const buttons = new Map();
	for (const choice of ACCENT_CHOICES) {
		const button = document.createElement("button");
		button.type = "button";
		button.className = "appearance-accent-swatch";
		button.setAttribute("data-accent", choice.value);
		button.setAttribute("role", "radio");
		button.setAttribute("aria-label", choice.label);
		button.title = choice.label;
		button.addEventListener("click", () => {
			current = choice.value;
			applyAccent(current);
			draw();
			note.textContent = "";
			try {
				void Promise.resolve(ctx.command("settings.save", { accent: current })).catch((error) => {
					note.textContent = "Accent: " + message(error);
				});
			} catch (error) {
				note.textContent = "Accent: " + message(error);
			}
		});
		buttons.set(choice.value, button);
		group.append(button);
	}
	const caption = document.createElement("span");
	caption.className = "label appearance-accent-label";
	caption.textContent = ACCENT_CHOICES.find((choice) => choice.value === current)?.label ?? "System default";
	section.append(caption);

	function draw() {
		for (const [value, button] of buttons) {
			button.setAttribute("aria-checked", value === current ? "true" : "false");
		}
		caption.textContent = ACCENT_CHOICES.find((choice) => choice.value === current)?.label ?? "System default";
	}
	draw();
	applyAccent(current);

	return {
		element: section,
		read: () => ({ accent: current }),
		choices: () => ACCENT_CHOICES.map((choice) => choice.value),
		render(settings) {
			const next = normalize(settings?.accent);
			if (next !== current) {
				current = next;
				draw();
			}
			applyAccent(current);
		},
	};
}
