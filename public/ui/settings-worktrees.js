// Worktrees section. Distinct directories come from session.list on the state bus;
// each row counts its sessions. Switch moves the active session through the same
// session.move command the header's Move control uses. Reveal is the crust opener
// plugin, called only on click, no second viewer, no removal (that is git's job).
// A star writes defaultWorktree; New session's picker lists that path first.
import { filterRows, mountWorktreeFilter } from "./worktree-filter.js";

// Worktrees are the distinct folders sessions run in. With none, the card says so:
// the list alone would leave a head over a void.
export const WORKTREES_EMPTY = "No worktrees yet. Start a session in a folder, or move a session with Move, and it appears here.";

function sessionsOf(ctx) {
	const raw = ctx.state?.get?.("sessions") ?? ctx.state?.sessions;
	return Array.isArray(raw) ? raw : [];
}

function button(label, aria) {
	const node = document.createElement("button");
	node.type = "button";
	node.className = "field-pick";
	node.textContent = label;
	node.setAttribute("aria-label", aria);
	return node;
}

export function mountWorktrees(ctx) {
	const element = document.createElement("section");
	element.className = "field settings-worktrees";
	element.id = "section-worktrees";
	const heading = document.createElement("h3");
	heading.className = "field-label";
	heading.textContent = "Worktrees";
	const list = document.createElement("div");
	list.className = "worktree-list";
	let query = "";
	let overrideDefault;
	let armedPath = "";
	const removed = new Set();
	const filter = mountWorktreeFilter((value) => {
		query = value;
		render();
	});
	const empty = document.createElement("p");
	empty.className = "settings-empty";
	empty.textContent = WORKTREES_EMPTY;
	element.append(heading, filter.element, list, empty);

	const note = document.createElement("p");
	note.className = "field-hint control-note";
	note.setAttribute("aria-live", "polite");
	element.append(note);

	async function reveal(path) {
		try {
			await globalThis.window?.crust?.invoke("opener", "openPath", { path });
		} catch (error) {
			note.textContent = `Reveal failed: ${String(error?.message ?? error)}`;
		}
	}

	function star(path, isDefault) {
		const next = isDefault ? "" : path;
		overrideDefault = next;
		render();
		note.textContent = "";
		void Promise.resolve(ctx.command("settings.save", { defaultWorktree: next }))
			.then(() => {
				note.textContent = next ? `Default ${path}` : "Default cleared";
			})
			.catch((error) => {
				note.textContent = `Default failed: ${String(error?.message ?? error)}`;
			});
	}

	function removeReason(path, count) {
		if (!path) return "worktree.remove needs a known worktree";
		if (count > 0) return "worktree.remove: sessions still use this worktree";
		return "";
	}

	async function remove(path) {
		if (armedPath !== path) {
			armedPath = path;
			render();
			note.textContent = `Press Confirm: Remove worktree again to remove ${path}.`;
			return;
		}
		armedPath = "";
		note.textContent = "";
		try {
			await ctx.invoke("worktree.remove", { id: path });
			removed.add(path);
			render();
			note.textContent = `Removed ${path}`;
			ctx.emit?.("sessions"); // the New session picker reloads worktree.recent on open
		} catch (error) {
			note.textContent = String(error?.message ?? error);
		}
	}

	function render() {
		const sessions = sessionsOf(ctx);
		const active = sessions.find((item) => item?.id === (ctx.state?.get?.("activeId") ?? ctx.state?.activeId));
		const counts = new Map();
		const titles = new Map();
		const branches = new Map();
		for (const session of sessions) {
			if (!session?.worktree) continue;
			counts.set(session.worktree, (counts.get(session.worktree) ?? 0) + 1);
			if (typeof session.title === "string") {
				titles.set(session.worktree, [...(titles.get(session.worktree) ?? []), session.title]);
			}
			if (typeof session.branch === "string") branches.set(session.worktree, session.branch);
		}
		const stored = ctx.state?.get?.("settings")?.defaultWorktree;
		const defaultPath =
			overrideDefault !== undefined ? overrideDefault : typeof stored === "string" ? stored : "";
		const descriptors = [];
		for (const [path, count] of counts) {
			if (removed.has(path)) continue;
			descriptors.push({
				path,
				count,
				title: (titles.get(path) ?? []).join(" "),
				branch: branches.get(path) ?? "",
			});
		}
		// A starred path stays removable even after its last session is gone.
		if (defaultPath && !counts.has(defaultPath) && !removed.has(defaultPath)) {
			descriptors.push({ path: defaultPath, count: 0, title: "", branch: "" });
		}
		filter.render(descriptors.length);
		empty.hidden = descriptors.length > 0;
		const rows = [];
		for (const { path, count } of filterRows(descriptors, query)) {
			const row = document.createElement("div");
			row.className = "worktree-row";
			const actions = document.createElement("div");
			actions.className = "worktree-actions";
			const isDefault = path === defaultPath;
			const name = document.createElement("span");
			name.className = "worktree-name";
			name.textContent = `${path} (${count})` + (isDefault ? " Default" : "");
			const starBtn = button(isDefault ? "★" : "☆", isDefault ? `Unstar ${path}` : `Star ${path}`);
			starBtn.addEventListener("click", () => star(path, isDefault));
			const switchBtn = button("Switch", `Switch to ${path}`);
			switchBtn.addEventListener("click", () => {
				const id = active?.id ?? ctx.state?.activeId ?? "";
				if (!id) return void (note.textContent = "Switch needs an active session.");
				note.textContent = "";
				void Promise.resolve(ctx.invoke("session.move", { id, worktree: path }))
					.then((answer) => {
						if (answer) note.textContent = `Moved to ${path}`;
					})
					.catch((error) => {
						note.textContent = `Switch failed: ${String(error?.message ?? error)}`;
					});
			});
			const revealBtn = button("Reveal", `Reveal ${path}`);
			revealBtn.addEventListener("click", () => void reveal(path));
			const reason = removeReason(path, count);
			const armed = armedPath === path;
			const removeBtn = button(
				armed ? "Confirm: Remove worktree" : "Remove",
				armed ? `Confirm: Remove worktree (${path})` : `Remove ${path}`,
			);
			removeBtn.disabled = Boolean(reason);
			if (reason) {
				removeBtn.setAttribute("title", reason);
				removeBtn.setAttribute("aria-description", reason);
			}
			removeBtn.addEventListener("click", () => {
				if (!reason) void remove(path);
			});
			actions.append(starBtn, switchBtn, revealBtn, removeBtn);
			row.append(name, actions);
			rows.push(row);
		}
		list.replaceChildren(...rows);
	}

	return { element, render };
}
