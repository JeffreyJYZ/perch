// Wave 112 — the blocking notice is a dock above the composer, and one semantic family.
import { readFileSync } from "node:fs";
import { expect, test } from "bun:test";
import { all, make, textOf } from "./test-dom.js";
import { refusalFor, renderRefusal, mountRefusal } from "./refusal-notice.js";
import { clearRefusal, invoke } from "./app-bridge.js";
import { stepNotice, welcome } from "./home-empty.js";

const HTML = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const CSS = readFileSync(new URL("./chrome-refusal.css", import.meta.url), "utf8");
const ONBOARDING = readFileSync(new URL("./onboarding.js", import.meta.url), "utf8");
const KEY = "model.list refused: provider key is not set";

function rules(text) {
	return [...text.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/([^{}]+)\{([^{}]*)\}/g)]
		.map((m) => ({ selector: m[1].trim().replace(/\s+/g, " "), body: m[2].trim() }));
}
function rule(selector) {
	const hit = rules(CSS).find((r) => r.selector === selector);
	expect(hit, `missing rule ${selector}`).toBeDefined();
	return hit.body;
}
function intersects(a, b) {
	const r1 = a.getBoundingClientRect();
	const r2 = b.getBoundingClientRect();
	return r1.left < r2.right && r1.right > r2.left && r1.top < r2.bottom && r1.bottom > r2.top;
}
function stateWith(notice) {
	const listeners = new Set();
	let current = notice;
	return {
		get: (key) => (key === "notice" ? current : undefined),
		set(key, value) {
			if (key !== "notice") return;
			current = value;
			for (const fn of [...listeners]) fn([key]);
		},
		subscribe(fn) {
			listeners.add(fn);
			return () => listeners.delete(fn);
		},
	};
}
function frame() {
	const main = make("main");
	const transcript = make("div");
	transcript.className = "transcript";
	transcript.scrollTop = 0;
	transcript.scrollHeight = 600;
	transcript.clientHeight = 200;
	const host = make("div");
	host.className = "refusal-host";
	const composer = make("div");
	composer.className = "composer-root";
	main.append(transcript, host, composer);
	transcript.rect = { left: 290, right: 1090, top: 120, bottom: 320, width: 800, height: 200 };
	host.rect = { left: 290, right: 1090, top: 350, bottom: 398, width: 800, height: 48 };
	composer.rect = { left: 290, right: 1090, top: 420, bottom: 540, width: 800, height: 120 };
	return { main, transcript, host, composer };
}

test("the dock is a sibling of the scroll box, directly above the composer", () => {
	const at = (id) => HTML.indexOf(`id="${id}"`);
	expect(at("transcript")).toBeGreaterThan(-1);
	expect(at("refusal-host")).toBeGreaterThan(at("transcript"));
	expect(at("refusal-host")).toBeLessThan(at("composer"));
	const scrollBox = HTML.slice(at("transcript"), HTML.indexOf("</div>", at("transcript")));
	expect(scrollBox).not.toContain("refusal-host");
	const host = rule(".app .refusal-host:not([hidden])");
	expect(host).toContain("flex: 0 0 auto");
	expect(host).not.toMatch(/position:\s*(absolute|fixed)/);
	expect(host).toContain("var(--tr-gutter");
	const box = rule(".app .notice-refusal");
	expect(box).toContain("max-inline-size: calc(var(--tr-column");
	expect(box).toContain("margin: 0 auto");
	expect(box).toContain("grid-template-columns: auto minmax(0, 1fr) auto");
});

test("the dock clears both neighbours and stays put at both scroll extremes", () => {
	const saved = globalThis.document;
	globalThis.document = { createElement: make };
	try {
		const { main, transcript, host, composer } = frame();
		const expectedTitle = refusalFor(KEY).title;
		const notice = renderRefusal(host, refusalFor(KEY), { command() {} });
		expect(notice.parent).toBe(host);
		expect(host.parent).toBe(main);
		expect(all(transcript, "notice-refusal")).toHaveLength(0);
		expect(all(main, "notice-refusal")).toHaveLength(1);
		expect(intersects(notice, transcript)).toBe(false);
		expect(intersects(notice, composer)).toBe(false);
		const before = JSON.stringify(notice.getBoundingClientRect());
		for (const top of [0, transcript.scrollHeight - transcript.clientHeight]) {
			transcript.scrollTop = top;
			expect(JSON.stringify(notice.getBoundingClientRect())).toBe(before);
		}
		expect(textOf(notice)).toContain(expectedTitle);
		expect(textOf(notice)).toContain(refusalFor(KEY).action);
		expect(textOf(notice)).not.toContain("refused:");
	} finally {
		globalThis.document = saved;
	}
});

test("a cleared condition removes the node, it is not merely hidden", () => {
	const saved = globalThis.document;
	globalThis.document = { createElement: make };
	try {
		const { main, host } = frame();
		const state = stateWith(refusalFor(KEY));
		const ctx = { state, subscribe: state.subscribe, command() {} };
		expect(mountRefusal(host, ctx)).not.toBeNull();
		expect(all(main, "notice-refusal")).toHaveLength(1);
		state.set("notice", null);
		expect(all(main, "notice-refusal")).toHaveLength(0);
		expect(host.children).toHaveLength(0);
		expect(host.hidden).toBe(true);
	} finally {
		globalThis.document = saved;
	}
});

test("a successful retry or saved fix clears the state the dock reads", async () => {
	const saved = globalThis.window;
	globalThis.window = { crust: { invoke: async () => ({ ok: true }) } };
	try {
		for (const name of ["model.list", "settings.save"]) {
			const state = stateWith(refusalFor(KEY));
			await invoke({ state }, name, {});
			expect(state.get("notice")).toBeNull();
		}
		const other = stateWith(refusalFor("about.get refused: offline"));
		expect(clearRefusal({ state: other }, "session.list")).toBe(false);
		expect(other.get("notice")).not.toBeNull();
	} finally {
		globalThis.window = saved;
	}
});

test("home still attaches its notice under step 02, never the dock", () => {
	const saved = globalThis.document;
	globalThis.document = { createElement: make };
	try {
		const view = welcome({ baseUrl: "", model: "" });
		view.steps.children[1].append(stepNotice(refusalFor(KEY)));
		expect(all(view.steps, "home-step-notice")).toHaveLength(1);
		expect(all(view.section, "notice-refusal")).toHaveLength(0);
		expect(ONBOARDING).toContain("view.steps?.children?.[1]?.append(stepNotice(notice))");
	} finally {
		globalThis.document = saved;
	}
});

test("the band and its action each carry one semantic family", () => {
	const band = rule(".app .notice-refusal");
	expect(band).toContain("background: var(--p-bg-raised)");
	expect(band).toContain("border: var(--p-hairline) solid var(--p-line)");
	expect(band).toContain("border-left: var(--p-marker-width) solid var(--p-warning)");
	expect(band).not.toMatch(/danger|warning-soft|accent/);
	const title = rule(".app .notice-title");
	const reason = rule(".app .notice-reason");
	expect(title).toContain("color: var(--p-fg-1)");
	expect(reason).toContain("color: var(--p-fg-3)");
	const action = rule(".app .notice-action");
	expect(action).toContain("border: var(--p-hairline) solid var(--p-accent)");
	expect(action).toContain("color: var(--p-fg-1)"); // AA on the raised notice; accent stays on the border
	const hover = rule(".app .notice-action:hover");
	expect(hover).toContain("var(--p-accent-soft)");
	const families = (text) => ["warning", "danger", "accent"].filter((f) => text.includes(`--p-${f}`));
	expect(families(band)).toEqual(["warning"]);
	expect(families(title + reason)).toEqual([]);
	expect(families(action + hover)).toEqual(["accent"]);
});
