// Wave 122 frame harness. Real modules, real sheets, fixture bridge from preview-stub.js.
// One scene per ?state=; no app launch, no WKWebView, no OS capture.
import { mount as mountState } from "/ui/state.js";
import { mount as mountSettings } from "/ui/settings.js";
import { mountPageZoom } from "/ui/page-zoom.js";
import { mount as mountPalette } from "/ui/palette.js";
import { trackOverflow } from "/ui/palette-rows.js";
import { welcome } from "/ui/home-empty.js";

const scene = new URLSearchParams(location.search).get("state") || "settings";
document.body.dataset.scene = scene;

const listeners = new Set();
const ctx = {
	invoke: (name, args = {}) => window.crust.invoke(name, args),
	emit(keys) { for (const fn of Array.from(listeners)) fn(keys); },
	subscribe(fn) {
		listeners.add(fn);
		return () => listeners.delete(fn);
	},
	command: async () => true,
	state: null,
};
mountState(document.body, ctx);

await window.crust.ready;
const [settings, models, sessions] = await Promise.all([
	ctx.invoke("settings.get"),
	ctx.invoke("model.list"),
	ctx.invoke("session.list"),
]);
ctx.state.set("settings", settings);
ctx.state.set("models", models);
// 19 real ACTIONS + 1 session = the 20 commands the brief asks for.
ctx.state.set("sessions", scene === "palette" ? sessions.slice(0, 1) : sessions);

function settingsRoot() {
	const root = document.createElement("section");
	root.id = "settings";
	root.className = "settings-root";
	const head = document.createElement("div");
	head.className = "settings-head";
	const label = document.createElement("span");
	label.className = "eyebrow";
	label.textContent = "Settings";
	const close = document.createElement("button");
	close.type = "button";
	close.textContent = "Close";
	head.append(label, close);
	root.append(head);
	document.body.append(root);
	mountSettings(root, ctx);
	mountPageZoom(); // app.js mounts this after Settings in the real page
	return root;
}

const ready = () => { document.body.dataset.ready = "true"; };

if (scene === "settings") {
	const root = settingsRoot();
	requestAnimationFrame(() => { root.scrollTop = 0; ready(); });
} else if (scene === "palette") {
	const host = document.createElement("div");
	host.id = "palette-host";
	host.className = "pick-host";
	document.body.append(host);
	const palette = mountPalette(host, ctx);
	palette.open();
	// open() tracks overflow before first layout in a bare page; repeat it once styles settle.
	requestAnimationFrame(() => {
		trackOverflow(document.getElementById("palette-list"));
		ready();
	});
} else if (scene === "appearance") {
	const root = settingsRoot();
	const view = welcome(ctx.state.settings);
	document.body.append(view.section);
	requestAnimationFrame(() => {
		root.querySelector("#section-appearance")?.scrollIntoView({ block: "start" });
		ready();
	});
} else {
	ready();
}
