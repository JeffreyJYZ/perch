// End-to-end dock padding. Nothing calls watchDockPad directly: the only entry
// points are the real terminal mount and the real browser-pane open, and every
// event below is fired through listeners those modules installed themselves.
import { expect, test } from "bun:test";
import { mount as mountTerminal } from "./terminal.js";
import { createBrowserPane } from "./browser-pane.js";
import { rig } from "./dock-pad.wiring.harness.js";

test("the real terminal mount follows open, window resize, growth, fullscreen and close", async () => {
	const r = rig();
	try {
		const ctx = { crust: r.crust };
		const terminal = mountTerminal(ctx, { resizeMs: 5 });
		expect(r.pad()).toBeUndefined(); // no dock: the variable is absent, CSS gutter applies
		const host = r.terminalHost();
		host.rect = { x: 0, y: 0, width: 600, height: 140 };
		await terminal.open();
		expect(r.pad()).toBe("140px");

		host.rect = { x: 0, y: 0, width: 600, height: 260 };
		r.resize();
		expect(r.pad()).toBe("260px");

		host.rect = { x: 0, y: 0, width: 600, height: 310 };
		r.dockGrew();
		expect(r.pad()).toBe("312px"); // 310 rounds up to the 4px grid

		host.rect = { x: 0, y: 0, width: 600, height: 420 };
		r.fullscreen();
		expect(r.pad()).toBe("420px");

		await terminal.close();
		expect(r.pad()).toBeUndefined(); // no dock: the variable is absent, CSS gutter applies
	} finally {
		r.restore();
	}
});

test("a lazily mounted browser dock is observed, re-measured, and detached on unmount", async () => {
	const r = rig();
	try {
		const ctx = { crust: r.crust };
		const terminal = mountTerminal(ctx, { resizeMs: 5 });
		expect(r.pad()).toBeUndefined(); // no dock: the variable is absent, CSS gutter applies

		const pane = createBrowserPane({ crust: r.crust, doc: r.doc, win: r.win, delay: 5, pollMs: 2 });
		await pane.open();
		expect(r.pad()).toBe("220px");
		r.dockChange(); // the real MutationObserver fires on the host insertion
		const browser = r.browserHost();
		const watcher = r.observers.find((o) => o.nodes.has(browser));
		expect(watcher).toBeDefined();

		r.browserHeight(330);
		r.resize();
		expect(r.pad()).toBe("332px"); // 330 rounds up to the 4px grid

		r.browserHeight(360);
		r.dockGrew();
		expect(r.pad()).toBe("360px");

		await pane.close();
		expect(r.pad()).toBeUndefined(); // no dock: the variable is absent, CSS gutter applies
		r.dockChange();
		expect(watcher.nodes.has(browser)).toBe(false);
		expect(watcher.unobserved).toContain(browser);

		const terminalHost = r.terminalHost();
		terminalHost.rect = { x: 0, y: 0, width: 600, height: 150 };
		await terminal.open();
		expect(r.pad()).toBe("152px"); // 150 rounds up to the 4px grid
		terminalHost.remove(); // unmount without going through close()
		r.dockChange();
		expect(watcher.nodes.has(terminalHost)).toBe(false);
		expect(watcher.unobserved).toContain(terminalHost);

		ctx.dockPad.stop();
		expect(watcher.disconnected).toBe(true);
		expect(r.mutations.every((m) => m.disconnected === true)).toBe(true);
		expect(r.pad()).toBeUndefined(); // no dock: the variable is absent, CSS gutter applies
		await terminal.close();
	} finally {
		r.restore();
	}
});
