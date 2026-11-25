// The `pick` screen seam opens the real chooser and leaves it on screen.
import { expect, test } from "bun:test";
import { mount as mountState } from "./state.js";
import { createCommander } from "./commands.js";

function rig(withPicker = true) {
	const listeners = new Set();
	const ctx = { subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); }, state: null, invoke: async () => undefined };
	ctx.state = mountState({}, ctx);
	const invokes = [];
	const warnings = [];
	let opens = 0;
	const crust = { invoke: async (...args) => { invokes.push(args); return { ok: true, clicked: true }; } };
	const command = createCommander({
		ctx, invoke: ctx.invoke, note() {},
		controls: {
			poll: { clear() {}, stop() {}, wake() {}, cursorFor: () => 0 },
			...(withPicker ? { projectPicker: { open: () => void opens++ } } : {}),
		},
		applyTheme() {}, refreshSessions: async () => {}, openSession: async () => {}, crust,
		warn: (line) => warnings.push(line),
	});
	return { command, invokes, warnings, opens: () => opens };
}

test("pick opens the picker once and never clicks Choose folder away", async () => {
	const r = rig();
	await r.command("pick.folder");
	expect(r.opens()).toBe(1);
	expect(r.invokes).toEqual([]);
	expect(r.warnings).toEqual([]);
});

test("pick names the missing picker once instead of failing silently", async () => {
	const r = rig(false);
	await r.command("pick.folder");
	expect(r.opens()).toBe(0);
	expect(r.invokes).toEqual([]);
	expect(r.warnings).toEqual(["pick: picker control not mounted; no dialog opened"]);
});
