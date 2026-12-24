// The page-level seam: boot the real module into a small DOM with a fake bridge,
// then look for the controls a person actually sees. No app launch, no cursor.

import { expect, test } from "bun:test";
import { find, textOf } from "./test-dom.js";
import { harness } from "./app.harness.js";

globalThis.__PERCH_NO_BOOT__ = true;
const { boot } = await import("./app.js");
globalThis.__PERCH_NO_BOOT__ = false;
const page = await Bun.file(new URL("../index.html", import.meta.url)).text();

test("the jobs host is mounted and draws a row for one background job", async () => {
	const h = harness();
	try {
		expect(page).toContain('id="jobs-host"'); // the shipped page provides the host
		await boot();
		await Bun.sleep(0);
		const host = h.nodes["jobs-host"];
		expect(find(host, "jobs-panel")).not.toBeNull();
		const row = find(host, "job-row");
		expect(textOf(row)).toContain("make");
		expect(find(host, "job-stop")).not.toBeNull();
		expect(h.calls.some(([ns, name, args]) => ns === "app.invoke" && name === "jobs" && args?.op === "list")).toBe(
			true,
		);
	} finally {
		h.restore();
	}
});

test("the schedule host is mounted and draws a due row from the schedule command", async () => {
	const h = harness();
	try {
		expect(page).toContain('id="schedule-host"');
		await boot();
		await Bun.sleep(0);
		const host = h.nodes["schedule-host"];
		expect(find(host, "schedule-panel")).not.toBeNull();
		const row = find(host, "schedule-row");
		expect(textOf(row)).toContain("check build");
		expect(textOf(row)).toContain("in 2m");
		expect(
			h.calls.some(([ns, name, args]) => ns === "app.invoke" && name === "schedule" && args?.op === "list"),
		).toBe(true);
	} finally {
		h.restore();
	}
});

test("first launch shows the onboarding panel in its own host", async () => {
	const h = harness();
	try {
		expect(page).toContain('id="onboarding-host"');
		await boot();
		await Bun.sleep(0);
		const panel = find(h.nodes["onboarding-host"], "onboarding");
		expect(panel).not.toBeNull();
		expect(textOf(find(panel, "onboarding-title"))).toBe("Welcome to perch.");
		expect(find(panel, "onboarding-action").textContent).toBe("Open settings");
	} finally {
		h.restore();
	}
});

test("session controls live in the header, never above New session in the rail", async () => {
	const h = harness();
	try {
		await boot();
		await Bun.sleep(0);
		const sidebar = h.nodes.sidebar;
		expect(sidebar.children[0]?.className).toContain("sidebar-tools");
		expect(textOf(sidebar.children[0])).toContain("New session");
		expect(find(sidebar, "session-menu")).toBeNull();
		expect(find(sidebar, "session-export")).toBeNull();
		const menu = find(h.nodes["session-meta"].parent, "session-menu");
		expect(menu).not.toBeNull();
		expect(find(menu, "session-export")).not.toBeNull();
		expect(find(menu, "session-stats")).not.toBeNull();
		expect(find(menu, "session-move")).not.toBeNull();
	} finally {
		h.restore();
	}
});
