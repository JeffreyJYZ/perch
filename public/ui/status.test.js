// One failure, one place: a boot refusal is a transcript note; a turn refusal keeps the banner.
import { expect, test } from "bun:test";
import { all, textOf } from "./test-dom.js";
import { harness } from "./app.harness.js";

globalThis.__PERCH_NO_BOOT__ = true;
const { boot, invoke } = await import("./app.js");
globalThis.__PERCH_NO_BOOT__ = false;

const BOOT_CALLS = ["settings.get", "model.list", "session.list"];

test("a refused boot call draws one transcript note and never touches the banner", async () => {
	const h = harness();
	const real = window.crust.invoke;
	window.crust.invoke = async (name, command, args) => {
		if (BOOT_CALLS.includes(name)) throw new Error("boot gate shut");
		return real(name, command, args);
	};
	try {
		await boot();
		await Bun.sleep(0);
		const notes = all(h.nodes.transcript, "tr-note").map(textOf);
		for (const name of BOOT_CALLS) {
			expect(notes.filter((text) => text.includes(`${name} refused: boot gate shut`)).length).toBe(1);
		}
		expect(h.nodes.banner.textContent).toBe("");
	} finally {
		h.restore();
	}
});

test("a refused turn still sets the banner", async () => {
	const h = harness();
	const real = window.crust.invoke;
	window.crust.invoke = async (name, command, args) => {
		if (name === "prompt") throw new Error("turn gate shut");
		return real(name, command, args);
	};
	try {
		await boot();
		await invoke("prompt", { id: "s1", text: "hello" });
		expect(h.nodes.banner.textContent).toBe("prompt refused: turn gate shut");
	} finally {
		h.restore();
	}
});
