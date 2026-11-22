// The `pick` screen seam: open the project picker, then drive its Choose folder
// control through crust's testing bridge. The bridge is faked; no app, no OS input.
import { expect, test } from "bun:test";
import { mount as mountState } from "./state.js";
import { createCommander } from "./commands.js";

const NOT_FOUND_WARNING = "pick: Choose folder control not-found or not clicked; no folder chosen";

function rig({ answer = { ok: true, clicked: true } } = {}) {
	const listeners = new Set();
	const ctx = {
		subscribe(fn) {
			listeners.add(fn);
			return () => listeners.delete(fn);
		},
		state: null,
		invoke: async () => undefined,
	};
	ctx.state = mountState({}, ctx);
	const invokes = [];
	const warnings = [];
	let opens = 0;
	const crust = {
		invoke: async (...args) => {
			invokes.push(args);
			if (answer instanceof Error) throw answer;
			return answer;
		},
	};
	const command = createCommander({
		ctx,
		invoke: ctx.invoke,
		note() {},
		controls: {
			poll: { clear() {}, stop() {}, wake() {}, cursorFor: () => 0 },
			projectPicker: { open: () => void opens++ },
		},
		applyTheme() {},
		refreshSessions: async () => {},
		openSession: async () => {},
		crust,
		warn: (line) => warnings.push(line),
	});
	return { command, invokes, warnings, opens: () => opens };
}

test("pick opens the picker then clicks Choose folder through the testing bridge once", async () => {
	const r = rig();
	await r.command("pick.folder");
	expect(r.opens()).toBe(1);
	expect(r.invokes).toEqual([["testing", "click", { selector: ".project-folder" }]]);
	expect(r.warnings).toEqual([]);
});

test("pick warns once and stops when the bridge reports the control not-found", async () => {
	const notFound = Object.assign(new Error("not-found"), { code: "not-found" });
	const r = rig({ answer: notFound });
	await r.command("pick.folder");
	expect(r.invokes).toEqual([["testing", "click", { selector: ".project-folder" }]]);
	expect(r.warnings).toEqual([NOT_FOUND_WARNING]);
});

test("pick warns once when the answer is not clicked", async () => {
	const r = rig({ answer: { ok: false, clicked: false } });
	await r.command("pick.folder");
	expect(r.invokes).toEqual([["testing", "click", { selector: ".project-folder" }]]);
	expect(r.warnings).toEqual([NOT_FOUND_WARNING]);
});
