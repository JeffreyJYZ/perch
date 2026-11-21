// The reload effect applies the returned settings to the page and draws one counted note.
// Bare DOM only: no app launch, no network.
import { afterEach, beforeEach, expect, test } from "bun:test";
import { runEffect } from "./palette-effect.js";
import { bindTabStrip } from "./tabs-modes.js";
import { scaleOf } from "./theme.js";

let savedDocument;
let savedWindow;
let root;
let ctx;
let store;
let invoked;
let answerBox;
let modes;
let unbind;

function makeRoot() {
	const props = {};
	return {
		dataset: {},
		attributes: {},
		style: {
			props,
			setProperty(key, value) { props[key] = value; },
			getPropertyValue(key) { return props[key]; },
		},
		lang: "",
		dir: "",
		setAttribute(key, value) { this.attributes[key] = String(value); },
		removeAttribute(key) { delete this.attributes[key]; },
	};
}

beforeEach(() => {
	savedDocument = globalThis.document;
	savedWindow = globalThis.window;
	root = makeRoot();
	globalThis.document = { documentElement: root, getElementById: () => null };
	store = { items: [], settings: null };
	ctx = {
		state: {
			get: (key) => store[key],
			set: (key, value) => { store[key] = value; },
		},
	};
	invoked = [];
	answerBox = { value: undefined, error: undefined };
	globalThis.window = {
		crust: {
			async invoke(name) {
				invoked.push(name);
				if (answerBox.error) throw new Error(answerBox.error);
				return answerBox.value;
			},
		},
	};
	modes = [];
	unbind = bindTabStrip({ setMode: (mode) => modes.push(mode) });
});

afterEach(() => {
	unbind?.();
	globalThis.document = savedDocument;
	globalThis.window = savedWindow;
});

test("the reload effect names both counts and applies the five appearance fields", async () => {
	const settings = {
		theme: "light",
		fontSize: 16,
		locale: "en",
		tabStrip: "compact",
		zoom: "150%",
	};
	answerBox.value = {
		ok: true,
		servers: 3,
		skills: [{ name: "a" }, { name: "b" }],
		settings,
	};
	await runEffect(ctx, { effect: "config.reload" });
	expect(invoked).toEqual(["config.reload"]);
	expect(store.items).toEqual([{
		kind: "note",
		text: "Configuration reloaded: 3 MCP servers, 2 skills.",
	}]);
	expect(root.dataset.theme).toBe("light");
	expect(root.style.props["--scale"]).toBe(scaleOf(16));
	expect(root.lang).toBe("en");
	expect(root.style.zoom).toBe("150%");
	expect(modes).toEqual(["compact"]);
	expect(store.settings).toEqual(settings);
});

test("a theme changed since the last reload is applied without a restart", async () => {
	answerBox.value = { ok: true, servers: 0, skills: [], settings: { theme: "dark", locale: "en" } };
	await runEffect(ctx, { effect: "config.reload" });
	expect(root.dataset.theme).toBe("dark");

	answerBox.value = { ok: true, servers: 0, skills: [], settings: { theme: "light", locale: "en" } };
	await runEffect(ctx, { effect: "config.reload" });
	// This is the assertion that a theme changed on disk is applied without a restart.
	expect(root.dataset.theme).toBe("light");
});

test("a reconcile failure draws the backend sentence verbatim, never a count", async () => {
	answerBox.error = "settings.json is unreadable";
	await runEffect(ctx, { effect: "config.reload" });
	expect(store.items).toEqual([{ kind: "note", text: "settings.json is unreadable" }]);
	expect(store.items.some((item) => item.text.includes("Configuration reloaded"))).toBe(false);
});
