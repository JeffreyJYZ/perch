// The composer owns its spellcheck attribute: off in both markup paths, toggled in place.
import { expect, test } from "bun:test";
import { make } from "./test-dom.js";
import { buildComposer, setSpellcheck } from "./composer-dom.js";

function withDocument(run) {
	const previous = globalThis.document;
	globalThis.document = { createElement: make };
	try {
		return run();
	} finally {
		globalThis.document = previous;
	}
}

test("the composer starts with spellcheck=\"false\"", () => {
	withDocument(() => {
		const built = buildComposer(null);
		expect(built.ta).toBeTruthy();
		expect(built.ta.getAttribute("spellcheck")).toBe("false");
	});
});

test("an adopted composer also starts with spellcheck=\"false\"", () => {
	const root = make("div");
	const form = make("div");
	form.id = "composer-form";
	const ta = make("textarea");
	ta.id = "prompt";
	form.append(ta);
	root.append(form);
	const adopted = buildComposer(root);
	expect(adopted.ta).toBe(ta);
	expect(adopted.ta.getAttribute("spellcheck")).toBe("false");
});

test("setSpellcheck only accepts a literal true, and always writes the attribute", () => {
	const ta = make("textarea");
	setSpellcheck(ta, true);
	expect(ta.getAttribute("spellcheck")).toBe("true");
	setSpellcheck(ta, false);
	expect(ta.getAttribute("spellcheck")).toBe("false");
	setSpellcheck(ta, "true");
	expect(ta.getAttribute("spellcheck")).toBe("false");
	setSpellcheck(null, true); // a bare test root has no textarea
});
