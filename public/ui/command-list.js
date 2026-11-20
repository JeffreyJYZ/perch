// The `/` command list. Open only while the composer is choosing a command name
// — a leading slash with no space yet. Filtering is literal; Enter selects,
// a second Enter runs, Escape leaves ordinary typing. Split from composer.js so
// both stay under the 200-line cap.

export const NAMES = ["compact", "undo", "redo", "diff", "rename", "delete", "import", "ask"];
const TAKES_ARG = new Set(["rename", "diff", "import", "ask"]);

export function mountCommandList(root, ta, ctx, opts) {
	const list = document.createElement("div");
	list.className = "cmd-list";
	list.setAttribute("role", "listbox");
	list.setAttribute("aria-label", "Commands");
	list.hidden = true;
	root.append(list);

	let names = [];
	let selected = 0;

	function mark() {
		for (let i = 0; i < list.children.length; i++) {
			const row = list.children[i];
			const on = i === selected;
			row.className = on ? "cmd-row cmd-selected" : "cmd-row";
			row.setAttribute("aria-selected", String(on));
		}
	}

	function close() {
		list.hidden = true;
		names = [];
		selected = 0;
	}

	function draw(query) {
		const q = String(query).toLowerCase();
		names = NAMES.filter((name) => name.includes(q));
		selected = 0;
		const rows = names.map((name) => {
			const row = document.createElement("button");
			row.type = "button";
			row.className = "cmd-row";
			row.textContent = "/" + name;
			row.setAttribute("role", "option");
			row.addEventListener("click", () => pick(name));
			return row;
		});
		list.replaceChildren(...rows);
		list.hidden = rows.length === 0;
		mark();
	}

	function pick(name) {
		ta.value = "/" + name + (TAKES_ARG.has(name) ? " " : "");
		close();
		opts.update();
		ta.focus?.();
	}

	function isOpen() {
		return !list.hidden && names.length > 0;
	}

	function sync() {
		if (opts.waiting()) {
			close();
			return;
		}
		// A slash with no whitespace yet means "choosing". Once an argument is
		// typed the list closes, so keys belong to the composer again.
		const m = /^\/([^\s]*)$/.exec(ta.value);
		if (m) draw(m[1]);
		else close();
	}

	function onInput() {
		sync();
	}

	function onKey(ev) {
		if (isOpen()) {
			if (ev.key === "ArrowDown" || ev.key === "ArrowUp") {
				ev.preventDefault();
				const step = ev.key === "ArrowDown" ? 1 : -1;
				selected = (selected + step + names.length) % names.length;
				mark();
				return true;
			}
			if (ev.key === "Enter" && !ev.shiftKey) {
				ev.preventDefault();
				pick(names[selected]);
				return true;
			}
			if (ev.key === "Escape") {
				ev.preventDefault();
				close();
				ta.value = ta.value.replace(/^\//, "");
				opts.setNote("Command list closed.");
				opts.update();
				return true;
			}
		}
		if (ev.key === "Enter" && !ev.shiftKey && ta.value.trim().startsWith("/")) {
			ev.preventDefault();
			const text = ta.value.trim();
			ta.value = "";
			close();
			opts.run(text);
			opts.update();
			return true;
		}
		return false;
	}

	return { list, close, isOpen, onInput, onKey };
}
