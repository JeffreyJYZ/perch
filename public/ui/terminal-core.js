// Pure terminal helpers: no DOM mounted here. Split from terminal.js so the dock's
// wiring stays under the line cap and the byte/key/ANSI rules stay independently testable.

export const STYLE_HREF = "/ui/terminal.css";
export const STYLE_ID = "perch-terminal-css";
export const DEFAULT_COLS = 80;
export const DEFAULT_ROWS = 10;
export const RESIZE_MS = 120;
const CHAR_W = 8;
const LINE_H = 16;
const MAX_LINES = 500;
const CSI = /^\x1b\[[0-?]*[ -/]*[@-~]/;
const CHARSET = /^\x1b[()*+][0-~]/;

export function linkStyles(doc) {
	const head = doc?.head;
	if (!head?.appendChild) return;
	if (Array.from(head.children ?? []).some((node) => node.href === STYLE_HREF)) return;
	const link = doc.createElement("link");
	link.id = STYLE_ID;
	link.rel = "stylesheet";
	link.href = STYLE_HREF;
	link.setAttribute?.("id", STYLE_ID);
	link.setAttribute?.("href", STYLE_HREF);
	head.appendChild(link);
}

/** The pty's grid from the pane's own pixels. No rect yet (tests, first paint) means defaults. */
export function gridSize(rect) {
	const width = Number(rect?.width ?? 0);
	const height = Number(rect?.height ?? 0);
	return {
		cols: width > 0 ? Math.max(20, Math.floor(width / CHAR_W)) : DEFAULT_COLS,
		rows: height > 0 ? Math.max(4, Math.floor(height / LINE_H)) : DEFAULT_ROWS,
	};
}

/** A `pty-data` chunk is base64 bytes, never text: decode to bytes for the streaming decoder. */
export function decodeFrame(chunk) {
	const base64 = String(chunk ?? "");
	if (typeof globalThis.atob === "function") {
		return Uint8Array.from(globalThis.atob(base64), (char) => char.charCodeAt(0));
	}
	return Uint8Array.from(Buffer.from(base64, "base64"));
}

// A pty stream is a byte stream, not plain text: decoding it once at the bridge and
// appending the result dumps CSI/OSC bytes into the <pre>. This screen keeps a cursor
// so CR overwrites and EL clears. Escape sequences split across frames stay pending.
export function createScreen() {
	let lines = [""];
	let row = 0;
	let col = 0;
	let pending = "";

	function ensure(target) {
		while (lines.length <= target) lines.push("");
		if (lines.length > MAX_LINES) {
			const dropped = lines.length - MAX_LINES;
			lines.splice(0, dropped);
			row -= dropped;
		}
	}

	function plain(segment) {
		for (const ch of segment) {
			if (ch === "\r") { col = 0; continue; }
			if (ch === "\n") { row += 1; col = 0; ensure(row); continue; }
			if (ch === "\b") { col = Math.max(0, col - 1); continue; }
			if (ch === "\t") { col = Math.ceil((col + 1) / 8) * 8; continue; }
			if (ch < " " || ch === "\x7f") continue; // BEL and other C0 bytes
			ensure(row);
			const line = lines[row];
			const before = line.length >= col ? line.slice(0, col) : line + " ".repeat(col - line.length);
			lines[row] = before + ch + line.slice(col + 1);
			col += 1;
		}
	}

	function oscLength(text) {
		const bel = text.indexOf("\x07", 2);
		const st = text.indexOf("\x1b\\", 2);
		if (bel < 0 && st < 0) return 0;
		if (bel < 0) return st + 2;
		if (st < 0) return bel + 1;
		return bel < st ? bel + 1 : st + 2;
	}

	function control(seq) {
		const final = seq.at(-1);
		const args = seq.slice(2, -1).split(";").map((part) => Number.parseInt(part, 10) || 0);
		const line = lines[row] ?? "";
		if (final === "m") return; // SGR colour is deliberately dropped
		if (final === "K") {
			const mode = args[0] ?? 0;
			lines[row] = mode === 0 ? line.slice(0, col) : mode === 1 ? line.slice(col + 1) : "";
		} else if (final === "A") row = Math.max(0, row - (args[0] || 1));
		else if (final === "B") { row += args[0] || 1; ensure(row); }
		else if (final === "C") col += args[0] || 1;
		else if (final === "D") col = Math.max(0, col - (args[0] || 1));
		else if (final === "G") col = Math.max(0, (args[0] || 1) - 1);
		else if (final === "H" || final === "f") {
			row = Math.max(0, (args[0] || 1) - 1);
			col = Math.max(0, (args[1] || 1) - 1);
			ensure(row);
		} else if (final === "J") {
			if ((args[0] ?? 0) === 2) { lines = [""]; row = 0; col = 0; }
			else if (args[0] === 0) { lines[row] = line.slice(0, col); lines.length = row + 1; }
		} else if (final === "P" || final === "X") {
			lines[row] = line.slice(0, col) + line.slice(col + (args[0] || 1));
		}
		// Every other CSI (cursor save, private modes, etc.) is consumed and dropped.
	}

	return {
		write(text) {
			let rest = pending + String(text ?? "");
			pending = "";
			while (rest) {
				const at = rest.indexOf("\x1b");
				if (at < 0) { plain(rest); break; }
				if (at > 0) { plain(rest.slice(0, at)); rest = rest.slice(at); }
				const csi = CSI.exec(rest);
				if (csi) { control(csi[0]); rest = rest.slice(csi[0].length); continue; }
				if (rest.startsWith("\x1b[")) { pending = rest.slice(0, 64); break; }
				const length = oscLength(rest);
				if (length > 0) { rest = rest.slice(length); continue; }
				if (rest.startsWith("\x1b]")) { pending = rest.slice(0, 64); break; }
				const charset = CHARSET.exec(rest);
				rest = rest.slice(charset ? charset[0].length : 2); // lone ESC + its byte dropped
			}
		},
		text: () => lines.join("\n"),
	};
}

/** Bytes for one keypress. Null means the key belongs to the rest of the page. */
export function keyBytes(event) {
	if (!event || event.metaKey || event.altKey) return null;
	const key = String(event.key ?? "");
	if (key === "Enter") return "\r";
	if (key === "Backspace") return "\x7f";
	if (key === "Tab") return "\t";
	if (key === "Escape") return "\x1b";
	const arrows = {
		ArrowUp: "\x1b[A", ArrowDown: "\x1b[B", ArrowRight: "\x1b[C", ArrowLeft: "\x1b[D",
	};
	if (arrows[key]) return arrows[key];
	if (event.ctrlKey && /^[a-z]$/i.test(key)) {
		return String.fromCharCode(key.toUpperCase().charCodeAt(0) - 64);
	}
	if (!event.ctrlKey && key.length === 1) return key;
	return null;
}

export function debounce(fn, ms = RESIZE_MS) {
	let timer;
	const wrapped = (...args) => {
		if (timer !== undefined) clearTimeout(timer);
		timer = setTimeout(() => {
			timer = undefined;
			fn(...args);
		}, ms);
	};
	wrapped.cancel = () => {
		if (timer !== undefined) clearTimeout(timer);
		timer = undefined;
	};
	return wrapped;
}
