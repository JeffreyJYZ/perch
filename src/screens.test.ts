/** The capture seam: exact action mapping, unknown names, and the built-bundle refusal. */
import { expect, test } from "bun:test";
import {
	BUNDLE_PATH,
	builtBundleMarker,
	screenActions,
	seamActions,
} from "./screens.ts";

const WORKTREE = "/work/perch";

test("each screen maps to exactly one parked action", () => {
	expect(screenActions("session", WORKTREE)).toEqual([
		{ action: "session.new", args: { worktree: WORKTREE } },
	]);
	expect(screenActions("settings", WORKTREE)).toEqual([{ action: "settings.open" }]);
	expect(screenActions("palette", WORKTREE)).toEqual([{ action: "palette.open" }]);
	expect(screenActions("model", WORKTREE)).toEqual([{ action: "model.pick" }]);
	expect(screenActions("terminal", WORKTREE)).toEqual([{ action: "terminal.toggle" }]);
	expect(screenActions("browser", WORKTREE)).toEqual([{ action: "browser.toggle" }]);
	expect(screenActions("light", WORKTREE)).toEqual([
		{ action: "settings.save", args: { theme: "light" } },
	]);
	expect(screenActions("dark", WORKTREE)).toEqual([
		{ action: "settings.save", args: { theme: "dark" } },
	]);
	expect(screenActions("appearance", WORKTREE)).toEqual([
		{ action: "settings.open", args: { section: "appearance" } },
	]);
	expect(screenActions("extensions", WORKTREE)).toEqual([
		{ action: "settings.open", args: { section: "skills" } },
	]);
	expect(screenActions("about", WORKTREE)).toEqual([
		{ action: "settings.open", args: { section: "about" } },
	]);
});

test("queue is skipped and an unknown name parks nothing", () => {
	expect(screenActions("queue", WORKTREE)).toEqual([]);
	expect(screenActions("nope", WORKTREE)).toEqual([]);
	expect(screenActions("", WORKTREE)).toEqual([]);
});

test("builtBundleMarker detects a bundle path, not a dev bun path", () => {
	expect(builtBundleMarker(`/Applications/perch-crust.app/Contents/MacOS/crust-app`)).toBe(BUNDLE_PATH);
	expect(builtBundleMarker(`/work/dist/perch-crust.app/Contents/MacOS/crust-app`)).toBe(BUNDLE_PATH);
	expect(builtBundleMarker("/Users/jyz/.bun/bin/bun")).toBeUndefined();
	expect(builtBundleMarker("/usr/bin/node")).toBeUndefined();
});

test("the dev-only guard refuses when a bundle marker is present", () => {
	expect(seamActions("settings", WORKTREE, BUNDLE_PATH)).toEqual([]);
	expect(seamActions("palette", WORKTREE, "built")).toEqual([]);
	// No screen set at all parks nothing either.
	expect(seamActions(undefined, WORKTREE)).toEqual([]);
});

test("in dev the guard parks the same action the pure mapping returns", () => {
	for (const name of [
		"session",
		"settings",
		"palette",
		"model",
		"terminal",
		"browser",
		"light",
		"dark",
	]) {
		expect(seamActions(name, WORKTREE, undefined)).toEqual(screenActions(name, WORKTREE));
	}
});

