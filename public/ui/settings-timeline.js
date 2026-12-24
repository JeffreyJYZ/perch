// Timeline group: transcript width, background and vertical rhythm. Native selects keep
// the keyboard and assistive-tech behaviour of every other settings row. A change
// applies the layout immediately; Save is what persists the values.

import { apply, CUSTOM_MAX, CUSTOM_MIN, DEFAULT_CUSTOM_WIDTH } from "./layout.js";

const GROUPS = [
	{
		key: "timelineWidth",
		label: "Width",
		aria: "Timeline width",
		fallback: "standard",
		options: [
			{ value: "narrow", label: "Narrow" },
			{ value: "standard", label: "Standard" },
			{ value: "wide", label: "Wide" },
			{ value: "custom", label: "Custom" },
		],
	},
	{
		key: "density",
		label: "Density",
		aria: "Timeline density",
		fallback: "comfortable",
		options: [
			{ value: "comfortable", label: "Comfortable" },
			{ value: "compact", label: "Compact" },
		],
	},
	{
		key: "timelineBackground",
		label: "Background",
		aria: "Timeline background",
		fallback: "canvas",
		options: [
			{ value: "canvas", label: "Canvas" },
			{ value: "raised", label: "Raised" },
		],
	},
];

export function mountTimeline() {
	const element = document.createElement("section");
	element.className = "field settings-timeline";
	element.id = "section-timeline";
	const heading = document.createElement("h3");
	heading.className = "label";
	heading.textContent = "Timeline";
	element.append(heading);

	const selects = {};
	for (const group of GROUPS) {
		const row = document.createElement("div");
		row.className = "field";
		const id = `timeline-${group.key}`;
		const label = document.createElement("label");
		label.className = "field-label";
		label.textContent = group.label;
		label.setAttribute("for", id);
		const select = document.createElement("select");
		select.className = "field-input";
		select.name = group.key;
		select.setAttribute("id", id);
		select.setAttribute("aria-label", group.aria);
		for (const option of group.options) {
			const entry = document.createElement("option");
			entry.value = option.value;
			entry.textContent = option.label;
			select.append(entry);
		}
		select.addEventListener("change", () => {
			if (group.key === "timelineWidth") update();
			else apply(read());
		});
		label.append(select);
		row.append(label);
		element.append(row);
		selects[group.key] = select;
	}

	// Custom is revealed only while the Width select names it. The number field uses
	// native min/max/step; the polite hint carries the one invalid-value line, never a
	// Save refusal. Save reads the last good width, so a half-typed value never persists.
	const customRow = document.createElement("div");
	customRow.className = "field timeline-custom";
	customRow.hidden = true;
	const customLabel = document.createElement("label");
	customLabel.className = "field-label";
	customLabel.textContent = "Custom width";
	customLabel.setAttribute("for", "timeline-customWidth");
	const custom = document.createElement("input");
	custom.type = "number";
	custom.min = String(CUSTOM_MIN);
	custom.max = String(CUSTOM_MAX);
	custom.step = "1";
	custom.className = "field-input";
	custom.id = "timeline-customWidth";
	custom.name = "customWidth";
	custom.setAttribute("aria-label", `Custom width (${CUSTOM_MIN}–${CUSTOM_MAX} rem)`);
	const hint = document.createElement("p");
	hint.className = "field-hint";
	hint.setAttribute("aria-live", "polite");
	customLabel.append(custom);
	customRow.append(customLabel, hint);
	element.append(customRow);

	let lastGood = DEFAULT_CUSTOM_WIDTH;

	function parsed() {
		const raw = custom.value.trim();
		const value = raw === "" ? Number.NaN : Number(raw);
		return Number.isFinite(value) && value >= CUSTOM_MIN && value <= CUSTOM_MAX ? value : undefined;
	}

	function setHint(text) {
		hint.textContent = text;
		custom.setAttribute("aria-invalid", text ? "true" : "false");
	}

	function update() {
		customRow.hidden = selects.timelineWidth.value !== "custom";
		const value = parsed();
		if (value !== undefined) lastGood = value;
		setHint("");
		apply(read());
	}

	function validate() {
		if (customRow.hidden) return;
		const value = parsed();
		if (value === undefined) {
			setHint(`Enter a whole number from ${CUSTOM_MIN} to ${CUSTOM_MAX} rem; keeping the last good width.`);
		} else {
			lastGood = value;
			setHint("");
		}
		apply(read());
	}

	custom.addEventListener("input", () => {
		const value = parsed();
		if (value !== undefined) lastGood = value;
		setHint(""); // clear premature errors while typing
		apply(read());
	});
	custom.addEventListener("change", validate);
	custom.addEventListener("blur", validate);

	function read() {
		return {
			timelineWidth: selects.timelineWidth.value,
			timelineBackground: selects.timelineBackground.value,
			density: selects.density.value,
			...(selects.timelineWidth.value === "custom" ? { customWidth: lastGood } : {}),
		};
	}

	return {
		element,
		read,
		render(settings) {
			for (const group of GROUPS) {
				const select = selects[group.key];
				select.value = group.options.some((option) => option.value === settings?.[group.key])
					? settings[group.key]
					: group.fallback;
			}
			const value = Number(settings?.customWidth);
			lastGood =
				Number.isFinite(value) && value >= CUSTOM_MIN && value <= CUSTOM_MAX
					? value
					: DEFAULT_CUSTOM_WIDTH;
			if (globalThis.document?.activeElement !== custom) custom.value = String(lastGood);
			customRow.hidden = selects.timelineWidth.value !== "custom";
			setHint("");
		},
	};
}
