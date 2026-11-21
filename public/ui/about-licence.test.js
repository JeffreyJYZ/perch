// The crust licence claim is guarded at test time: the row's token must match the
// license field of the installed crust package, so a relicence fails instead of shipping stale text.
import { readFileSync } from "node:fs";
import { expect, test } from "bun:test";
import { find, make, textNode, textOf } from "./test-dom.js";
import { mount } from "./about-pane.js";

const INFO = {
	name: "perch-crust",
	version: "0.1.0",
	id: "app.crust.perch-crust",
	crustVersion: "0.2.11",
	model: "vendor/model",
	dataDir: "/tmp/perch-data",
	logPath: "/tmp/perch-data/logs/app.jsonl",
};

/** Read the installed package, never a remembered SPDX string. */
function installedCrustLicense() {
	const url = new URL("../package.json", import.meta.resolve("crust"));
	const pkg = JSON.parse(readFileSync(url, "utf8"));
	return pkg.license;
}

test("third-party crust licence token matches the installed crust package license", async () => {
	const savedWindow = globalThis.window;
	const savedDocument = globalThis.document;
	globalThis.window = { crust: { invoke: async () => INFO } };
	globalThis.document = { createElement: make, createTextNode: textNode, activeElement: null };
	try {
		const root = make("div");
		root.append(mount({ state: { get: () => "" }, subscribe() {} }).element);
		await Bun.sleep(0);
		const value = find(find(root, "about-third-party"), "about-value");
		const token = textOf(value).match(/^crust[^(]*\(([^)]+)\)/)?.[1];
		expect(token).toBe(installedCrustLicense());
	} finally {
		globalThis.window = savedWindow;
		globalThis.document = savedDocument;
	}
});
