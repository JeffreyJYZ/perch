// Control bytes from the pty are a stream, not a string to append. Pure screen rules
// and the dock's one CSS cap live here; no app launch, no network.
import { readFileSync } from "node:fs";
import { expect, test } from "bun:test";
import { createScreen } from "./terminal-core.js";

const CSS = readFileSync(new URL("./terminal.css", import.meta.url), "utf8");
const rule = (selector) => {
	const at = CSS.indexOf(`${selector} {`);
	expect(at).toBeGreaterThanOrEqual(0);
	return CSS.slice(at, CSS.indexOf("}", at));
};

test("carriage return goes to column 0 and overwrites what was there", () => {
	const screen = createScreen();
	screen.write("hello\rXY");
	expect(screen.text()).toBe("XYllo");
});

test("SGR colour sequences are dropped, not shown as text", () => {
	const screen = createScreen();
	screen.write("\x1b[1m\x1b[36mready\x1b[0m now");
	expect(screen.text()).toBe("ready now");
	expect(screen.text()).not.toContain("\x1b");
});

test("erase-line clears from the cursor to the end of the line", () => {
	const screen = createScreen();
	screen.write("hello\r\x1b[2C\x1b[K");
	expect(screen.text()).toBe("he");
	screen.write("XY");
	expect(screen.text()).toBe("heXY");
});

test("a plain line is unchanged; backspace, tab and newline keep their terminal meaning", () => {
	const screen = createScreen();
	screen.write("plain line");
	expect(screen.text()).toBe("plain line");
	screen.write("\bZ");
	expect(screen.text()).toBe("plain linZ");
	const other = createScreen();
	other.write("a\tb");
	expect(other.text()).toBe("a       b");
	other.write("\nnext");
	expect(other.text()).toBe("a       b\nnext");
});

test("CSI and OSC split across frames are held until their final byte arrives", () => {
	const screen = createScreen();
	screen.write("a\x1b[");
	expect(screen.text()).toBe("a");
	screen.write("36mb");
	expect(screen.text()).toBe("ab");
	screen.write("x\x1b]0;title");
	screen.write("\x07y");
	expect(screen.text()).toBe("abxy");
	screen.write("s\x1b]0;other\x1b\\t");
	expect(screen.text()).toBe("abxyst");
});

test("every CSI is consumed, including cursor moves, private modes and a lone ESC", () => {
	const screen = createScreen();
	screen.write("\x1b[?2004h\x1b[1;1Hgo\x1b[2D!\x1b[999m\x1bZ!");
	expect(screen.text()).toBe("!!");
});

test("the dock caps itself at 38vh and only the output area scrolls", () => {
	expect(rule(".terminal-dock")).toContain("max-height: 38vh");
	expect(rule(".terminal-dock")).not.toMatch(/overflow:\s*auto/);
	expect(rule(".terminal-log")).toContain("overflow: auto");
	expect(rule(".terminal-input")).toContain("flex: 0 0 auto");
});
