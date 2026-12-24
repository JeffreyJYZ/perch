// Pure DOM for the right-hand review pane. No bridge calls and no diff parser:
// every diff block goes through transcript-diff.js's tint(), the same renderer
// the transcript's review row uses. The controller owns "invoke once per open".
import { tint } from "./transcript-diff.js";

export const EMPTY_LINE = "No changes in this session yet. Run a turn to see changes here.";
export const NO_SESSION_LINE = "Open a session to review its changes.";
export const LOADING_LINE = "Loading diff…";
// The backend's no-files answer is an empty state, not a failure. Only this
// exact reason is treated as one; every other refusal stays verbatim and red.
export const NO_FILES_REASON = "the last finished turn wrote no files";

/** `+n −n` for a single file's unified diff. The +++/--- headers are not lines of change. */
export function counts(diff) {
	const lines = String(diff ?? "").split("\n");
	let add = 0;
	let del = 0;
	for (const line of lines) {
		if (line.startsWith("+++") || line.startsWith("---")) continue;
		if (line.startsWith("+")) add += 1;
		else if (line.startsWith("-")) del += 1;
	}
	return { add, del };
}

/** A native disclosure per file: <summary> first, keyboard and find-in-page for free. */
export function buildPane(doc) {
	const host = doc.createElement("aside");
	host.className = "review-pane";
	host.id = "review-pane";
	host.setAttribute("role", "region");
	host.setAttribute("aria-label", "Review changes");

	const head = doc.createElement("div");
	head.className = "rp-head";
	const title = doc.createElement("span");
	title.className = "rp-title";
	title.textContent = "Review";
	const close = doc.createElement("button");
	close.type = "button";
	close.className = "rp-close";
	close.textContent = "×";
	close.setAttribute("aria-label", "Close review pane");
	head.append(title, close);

	const list = doc.createElement("div");
	list.className = "rp-list";
	host.append(head, list);
	return { host, list, close };
}

/** One line in the list: the exact empty / refusal / loading sentence, verbatim. */
export function drawLine(doc, list, cls, text) {
	const line = doc.createElement("p");
	line.className = cls;
	line.textContent = String(text ?? "");
	list.replaceChildren(line);
	return line;
}

/**
 * Draw one disclosure per file. The <pre class="tr-diff"> is filled with the
 * file's diff text and handed to tint(); no second parser touches the text, so
 * an expanded row reads exactly like the transcript row for the same file.
 */
export function drawFiles(doc, list, files, opts = {}) {
	const comments = opts.comments ?? {};
	const onAdd = typeof opts.onAdd === "function" ? opts.onAdd : () => [];
	const rows = [];
	for (const [index, file] of (Array.isArray(files) ? files : []).entries()) {
		const path = String(file?.path ?? "");
		const diff = String(file?.diff ?? "");
		const row = doc.createElement("details");
		row.className = "rp-file";
		const summary = doc.createElement("summary");
		summary.className = "rp-file-head";
		const name = doc.createElement("span");
		name.className = "rp-file-path";
		name.textContent = path;
		const count = doc.createElement("span");
		count.className = "rp-file-count";
		const { add, del } = counts(diff);
		count.textContent = `+${add} −${del}`;
		summary.append(name, count);
		const mine = Array.isArray(comments[path]) ? comments[path] : [];
		const control = buildCommentControl(doc, path, index, mine, onAdd);
		summary.append(control.toggle);
		const body = doc.createElement("div");
		body.className = "rp-file-body";
		const pre = doc.createElement("pre");
		pre.className = "tr-diff";
		pre.textContent = diff;
		body.append(pre, control.pop);
		row.append(summary, body);
		rows.push(row);
		// tint() swaps a fresh <pre> in through the parent, so the node is in the row first.
		const block = tint(pre);
		block.setAttribute?.("tabindex", "0");
		block.setAttribute?.("role", "region");
		block.setAttribute?.("aria-label", `${path} diff`);
	}
	list.replaceChildren(...rows);
	return rows;
}

export const commentLabel = (n) => `${n} comments`;

/**
 * Inline comment popover on a file row: a button holding the `N comments` count,
 * a hidden textarea, Enter to add and Escape to cancel. No polyfill or network:
 * the manual disclosure is the fallback the popover guidance allows, and focus
 * returns to the trigger on close so keyboard users keep their place.
 */
export function buildCommentControl(doc, path, index, mine, onAdd) {
	const toggle = doc.createElement("button");
	toggle.type = "button";
	toggle.className = "rp-comment";
	toggle.setAttribute("aria-expanded", "false");
	toggle.setAttribute("aria-label", `Comments on ${path}`);
	const label = doc.createElement("span");
	label.className = "rp-comment-label";
	label.textContent = commentLabel(mine.length);
	toggle.append(label);

	const pop = doc.createElement("div");
	pop.className = "rp-comment-pop";
	pop.id = `rp-comment-${index}`;
	pop.hidden = true;
	toggle.setAttribute("aria-controls", pop.id);
	const area = doc.createElement("textarea");
	area.className = "rp-comment-input";
	area.setAttribute("aria-label", `Add a comment on ${path}`);
	area.placeholder = "Add a comment";
	pop.append(area);

	const hide = () => {
		pop.hidden = true;
		toggle.setAttribute("aria-expanded", "false");
	};
	toggle.addEventListener("click", () => {
		const open = pop.hidden;
		pop.hidden = !open;
		toggle.setAttribute("aria-expanded", open ? "true" : "false");
		if (open) area.focus?.();
	});
	area.addEventListener("keydown", (event) => {
		if (event.key === "Escape") {
			event.preventDefault?.();
			area.value = "";
			hide();
			toggle.focus?.();
			return;
		}
		if (event.key !== "Enter" || event.shiftKey) return;
		event.preventDefault?.();
		const text = String(area.value ?? "").trim();
		if (!text) return;
		void Promise.resolve(onAdd(path, text))
			.then((next) => {
				label.textContent = commentLabel(Array.isArray(next) ? next.length : mine.length + 1);
				area.value = "";
				hide();
				toggle.focus?.();
			})
			.catch(() => {}); // a refused add leaves the text and the popover open
	});
	return { toggle, pop, area, label };
}

/** Two-press Create Git repo control. First press arms, second confirms once. */
export function buildGitControl(doc, onConfirm) {
	const host = doc.createElement("div");
	host.className = "rp-git";
	const button = doc.createElement("button");
	button.type = "button";
	button.className = "rp-git-init";
	let armed = false;
	const disarm = () => {
		armed = false;
		button.textContent = "Create Git repo";
		button.setAttribute("aria-pressed", "false");
	};
	disarm();
	button.addEventListener("click", () => {
		if (!armed) {
			armed = true;
			button.textContent = "Confirm: Create Git repo";
			button.setAttribute("aria-pressed", "true");
			return;
		}
		disarm();
		void onConfirm();
	});
	host.append(button);
	return { host, button, disarm };
}
