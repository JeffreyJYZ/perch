// Shared page-unit harness for the connect pane. No app, no network: a stubbed crust bridge
// records app commands and plugin calls separately, and a fake clipboard records writes.
import { find, make } from "./test-dom.js";
import { mount } from "./connect-pane.js";

export const SECRET = "6b3f9c-secret-server-token";
export const SERVER_URL = "http://127.0.0.1:4317";
export const RUNNING = {
	ok: true,
	enabled: true,
	url: SERVER_URL,
	tokenPath: "/tmp/perch/server.json",
};

export function harness({
	status = RUNNING,
	token = { ok: true, token: SECRET },
	statusError,
} = {}) {
	const savedDocument = globalThis.document;
	const savedWindow = globalThis.window;
	const savedNav = Object.getOwnPropertyDescriptor(globalThis, "navigator");
	const calls = [];
	const plugins = [];
	const written = [];
	globalThis.document = { createElement: make, activeElement: null };
	globalThis.window = {
		crust: {
			ready: Promise.resolve(),
			async invoke(name, cmd, args) {
				if (cmd) {
					plugins.push({ ns: name, cmd, args });
					return undefined;
				}
				calls.push(name);
				if (name === "server.status") {
					if (statusError) throw new Error(statusError);
					return status;
				}
				if (name === "server.token") {
					if (token instanceof Error) throw token;
					return token;
				}
				return undefined;
			},
		},
	};
	globalThis.navigator = {
		clipboard: {
			async writeText(text) {
				written.push(text);
			},
		},
	};
	const host = make("div");
	const toggle = make("input");
	const pane = mount({}, host, toggle);
	return {
		host,
		pane,
		calls,
		plugins,
		written,
		toggle,
		byClass: (cls) => find(host, cls),
		restore() {
			if (savedNav) Object.defineProperty(globalThis, "navigator", savedNav);
			else delete globalThis.navigator;
			globalThis.window = savedWindow;
			globalThis.document = savedDocument;
		},
	};
}

export const flush = () => Bun.sleep(0);
