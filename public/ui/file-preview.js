// The Preview row action. It shows a file in crust's own system panel and draws a
// refusal verbatim under the row. A refusal NEVER falls back to opening another app:
// crust's Linux refusal text even names opener.openPath — that is a sentence, not a call.

const lines = new WeakMap();
const announcers = new WeakMap();

/** One polite live region per document; a region that is *shown* is not announced reliably. */
function announcer(doc) {
	let node = announcers.get(doc);
	if (!node) {
		node = doc.createElement("div");
		node.className = "file-preview-announcer visually-hidden";
		node.setAttribute("aria-live", "polite");
		doc.body.append(node);
		announcers.set(doc, node);
	}
	return node;
}

function refusalLine(row) {
	let line = lines.get(row);
	if (!line) {
		line = document.createElement("div");
		line.className = "file-action-refusal";
		row.append(line);
		lines.set(row, line);
	}
	return line;
}

const sentence = (value) => String(value?.message ?? value);

export function createPreview({ crust, worktreeOf, toAbsolute, rowOf }) {
	const plugin = crust ?? globalThis.window?.crust;
	const doc = globalThis.document;
	let open = false;
	let control = null;

	function draw(text) {
		const row = rowOf?.();
		if (row) refusalLine(row).textContent = text;
		if (doc) announcer(doc).textContent = text;
	}

	function closeControl() {
		const head = doc?.querySelector?.(".file-viewer-head");
		if (!head) return null;
		if (!control) {
			control = doc.createElement("button");
			control.type = "button";
			control.className = "ghost file-preview-close";
			control.textContent = "Close preview";
			control.hidden = true;
			control.addEventListener("click", () => void hide());
			head.append(control);
		}
		return control;
	}

	async function hide() {
		open = false;
		if (control) control.hidden = true;
		try {
			const answer = await plugin?.invoke("preview", "hide", {});
			draw(answer && answer.ok === false ? sentence(answer) : "");
		} catch (error) {
			draw(sentence(error));
		}
	}

	async function show(path) {
		if (open) return hide(); // a second Preview press hides, never opens a second panel
		const worktree = worktreeOf?.();
		if (!worktree) return void draw("Preview refused: this session has no worktree.");
		try {
			const answer = await plugin?.invoke("preview", "show", { path: toAbsolute(worktree, path) });
			if (answer && answer.ok === false) return void draw(sentence(answer));
			open = true;
			const button = closeControl();
			if (button) button.hidden = false;
			draw("");
		} catch (error) {
			draw(sentence(error));
		}
	}

	doc?.addEventListener?.("keydown", (event) => {
		if (event.key === "Escape" && open) {
			event.preventDefault();
			void hide();
		}
	});

	return { show, hide };
}
