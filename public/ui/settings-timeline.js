// Timeline group: transcript width and vertical rhythm. Native selects keep the
// keyboard and assistive-tech behaviour of every other settings row. A change
// applies the layout immediately; Save is what persists both values.

import { apply } from "./layout.js";

const GROUPS = [
	{
		key: "timelineWidth",
		label: "Width",
		aria: "Timeline width",
		options: [
			{ value: "narrow", label: "Narrow" },
			{ value: "standard", label: "Standard" },
			{ value: "wide", label: "Wide" },
		],
	},
	{
		key: "density",
		label: "Density",
		aria: "Timeline density",
		options: [
			{ value: "comfortable", label: "Comfortable" },
			{ value: "compact", label: "Compact" },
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
		select.addEventListener("change", () => apply(read()));
		label.append(select);
		row.append(label);
		element.append(row);
		selects[group.key] = select;
	}

	function read() {
		return {
			timelineWidth: selects.timelineWidth.value,
			density: selects.density.value,
		};
	}

	return {
		element,
		read,
		render(settings) {
			selects.timelineWidth.value =
				GROUPS[0].options.some((option) => option.value === settings?.timelineWidth)
					? settings.timelineWidth
					: "standard";
			selects.density.value =
				GROUPS[1].options.some((option) => option.value === settings?.density)
					? settings.density
					: "comfortable";
		},
	};
}
