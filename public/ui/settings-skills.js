// Extensions: discovered skills. The backend's `skills.list` is the only source —
// the one discover() walker behind it sweeps the roots; this pane only draws them.
let styles = false;
function linkStyles() {
	if (styles || !globalThis.document?.head) return;
	styles = true;
	const style = globalThis.document.createElement("style");
	style.textContent = `
.skills-pane .skills-count { display: flex; align-items: baseline; gap: var(--p-space-2); font-size: var(--p-type-micro-size); letter-spacing: normal; text-transform: none; color: var(--p-fg-2); }
.skills-pane .skills-count-value { color: var(--p-fg-3); font-family: var(--p-font-mono); }
.skills-list { display: grid; gap: 8px; min-width: 0; }
.skills-rows { display: grid; gap: 8px; min-width: 0; }
.skills-row { display: grid; gap: 2px; min-width: 0; padding: 8px 12px; background: var(--bg-layer); border: 1px solid var(--line); border-radius: var(--radius, 4px); }
.skills-name { font: calc(12px * var(--scale))/1.5 var(--mono); color: var(--text-base); }
.skills-description { margin: 0; font-size: calc(11px * var(--scale)); color: var(--text-muted); }
.skills-clamp-2 { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-clamp: 2; overflow: clip; }
.skills-root { font: calc(11px * var(--scale))/1.5 var(--mono); color: var(--text-faint); overflow-wrap: anywhere; min-width: 0; }
.skills-note { margin: 0; min-height: calc(16px * var(--scale)); font-size: calc(11px * var(--scale)); line-height: 1.5; color: var(--text-muted); }
`;
	globalThis.document.head.appendChild(style);
}

export const EMPTY_SKILLS = "No skills found in .perch/skills, ~/.agents/skills or ~/.claude/skills. Add a skill to one of those directories.";

export function mountSkills(root, ctx) {
	linkStyles();
	const box = document.createElement("section");
	box.className = "field skills-pane";
	box.id = "section-skills";
	const title = document.createElement("h3");
	title.className = "label";
	title.textContent = "Extensions";
	const count = document.createElement("p");
	count.className = "skills-count";
	const countHead = document.createElement("span");
	countHead.textContent = "Skills";
	const countValue = document.createElement("span");
	countValue.className = "skills-count-value";
	countValue.textContent = "0";
	count.append(countHead, countValue);
	const list = document.createElement("div");
	list.className = "skills-list";
	// One polite live region for the section: its text changes, it is never created per error.
	const note = document.createElement("p");
	note.className = "field-hint skills-note";
	note.setAttribute("aria-live", "polite");
	const rows = document.createElement("div");
	rows.className = "skills-rows";
	list.append(note, rows);
	box.append(title, count, list);
	root.append(box);

	function draw(skills) {
		countValue.textContent = String(skills.length);
		note.textContent = skills.length === 0 ? EMPTY_SKILLS : "";
		const drawn = [];
		for (const skill of skills) {
			const row = document.createElement("div");
			row.className = "skills-row";
			const name = document.createElement("span");
			name.className = "skills-name";
			name.textContent = skill.name;
			const description = document.createElement("p");
			description.className = "skills-description";
			const full = typeof skill.description === "string" ? skill.description : "";
			description.textContent = full; // the whole text stays in the DOM and the accessible name
			if (full !== "") {
				description.classList.add("skills-clamp-2");
				description.setAttribute("title", full);
			}
			const path = document.createElement("span");
			path.className = "skills-root";
			path.textContent = skill.root;
			row.append(name, description, path);
			drawn.push(row);
		}
		rows.replaceChildren(...drawn);
	}

	let loaded = false;
	function load() {
		if (loaded) return Promise.resolve(undefined);
		loaded = true;
		if (typeof ctx.invoke !== "function") return Promise.resolve(undefined);
		return Promise.resolve(
			ctx.invoke("skills.list", {}, {
				quiet: true,
				onFailure: (sentence) => {
					count.textContent = "Skills";
					note.textContent = sentence; // the section's own line, never a transcript note
					rows.replaceChildren();
				},
			}),
		).then((answer) => {
			if (answer?.ok && Array.isArray(answer.skills)) draw(answer.skills);
		});
	}
	// Panes here refresh from the state bus; the first tick loads the list once.
	if (typeof ctx.subscribe === "function") ctx.subscribe(() => void load());

	return { element: box, count, note, rows, load };
}
