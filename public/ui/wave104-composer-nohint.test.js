// Regression for the page-run failure: after #hint was removed, a stale writer
// still tried hint.textContent. Mount against a DOM with no hint at all.
import { expect, test } from "bun:test";
import { make } from "./test-dom.js";
import { mount as mountComposer } from "./composer.js";
import { NO_MODEL_PLACEHOLDER } from "./composer-dom.js";

test("a page DOM with no hint node mounts without a throw", () => {
	const saved = globalThis.document;
	globalThis.document = { createElement: make };
	try {
		const node = (id, tag = "div", cls = "") => {
			const made = make(tag);
			made.id = id;
			made.className = cls;
			return made;
		};
		const root = node("");
		const form = node("composer-form", "div", "composer");
		const wrap = node("", "div", "composer-input-wrap");
		const ta = node("prompt", "textarea", "composer-input");
		wrap.append(node("composer-mode-prefix", "span", "composer-mode-prefix"), ta);
		const actions = node("composer-actions", "div", "composer-actions");
		actions.append(
			node("composer-menu-open", "button", "composer-overflow"),
			node("send", "button", "composer-send primary"),
			node("stop", "button", "composer-stop"),
		);
		const model = node("composer-model", "button", "composer-model is-empty");
		model.append(node("composer-model-label", "span", "composer-model-label"));
		const foot = node("", "div", "composer-foot");
		foot.append(model, actions);
		const reason = node("composer-reason", "span", "sr-only composer-reason");
		form.append(
			wrap, node("chips", "div", "attach-chips"), node("attach-file", "input", "attach-file"),
			node("attach", "button", "composer-attach"), foot, node("composer-menu", "div", "composer-menu"),
			reason, node("composer-tip", "p", "composer-tip"),
			node("composer-note", "p", "sr-only control-note"),
		);
		root.append(form);
		const ctx = {
			state: { activeId: "s1", turn: "idle", get: (key) => ({ activeId: "s1" })[key] },
			subscribe() {},
			command() {},
		};
		expect(() => mountComposer(root, ctx)).not.toThrow();
		expect(ta.placeholder).toBe(NO_MODEL_PLACEHOLDER);
		expect(ta.getAttribute("aria-describedby")).toBe("composer-reason");
		expect(reason.textContent).toBeTruthy();
	} finally { globalThis.document = saved; }
});
