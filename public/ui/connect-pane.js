// The loopback server block's live state. Status exposes only the port and the path; the token
// is read through the pairing controller and only ever lands in a link href or the clipboard.
import { createPairing } from "./pairing-link.js";

let nextId = 0;

function message(error) {
	if (error == null) return "request failed";
	return typeof error === "string" ? error : error.message || String(error);
}

/** Status, token path and a reveal-on-demand token, appended to the existing toggle block. */
export function mount(ctx, host, toggle) {
	const id = `connect-token-${++nextId}`;
	const element = document.createElement("div");
	element.className = "connect-pane";

	const status = document.createElement("p");
	status.className = "field-hint connect-status";
	status.setAttribute("aria-live", "polite");
	status.textContent = "Off";

	const pathRow = document.createElement("div");
	pathRow.className = "connect-row";
	const pathLabel = document.createElement("span");
	pathLabel.className = "about-label";
	pathLabel.textContent = "Token file";
	const path = document.createElement("span");
	path.className = "about-value connect-token-path";
	path.textContent = "—";
	const copyPath = document.createElement("button");
	copyPath.type = "button";
	copyPath.className = "about-copy-button";
	copyPath.textContent = "Copy token path";
	copyPath.setAttribute("aria-label", "Copy token path");
	const pathTip = document.createElement("span");
	pathTip.className = "copy-tip";
	pathTip.setAttribute("role", "status");
	pathRow.append(pathLabel, path, copyPath, pathTip);

	const tokenRow = document.createElement("div");
	tokenRow.className = "connect-row connect-token-row";
	tokenRow.hidden = true;
	const tokenLabel = document.createElement("span");
	tokenLabel.className = "about-label";
	tokenLabel.textContent = "Token";
	const token = document.createElement("span");
	token.className = "about-value connect-token";
	token.id = id;
	token.hidden = true;
	const copyToken = document.createElement("button");
	copyToken.type = "button";
	copyToken.className = "about-copy-button connect-copy-token";
	copyToken.textContent = "Copy token";
	copyToken.setAttribute("aria-label", "Copy token");
	copyToken.hidden = true;
	const tokenTip = document.createElement("span");
	tokenTip.className = "copy-tip";
	tokenTip.setAttribute("role", "status");
	tokenRow.append(tokenLabel, token, copyToken, tokenTip);

	const controls = document.createElement("div");
	controls.className = "connect-controls";
	const reveal = document.createElement("button");
	reveal.type = "button";
	reveal.className = "connect-reveal";
	reveal.textContent = "Reveal token";
	reveal.setAttribute("aria-label", "Reveal token");
	reveal.setAttribute("aria-controls", id);
	reveal.setAttribute("aria-expanded", "false");
	const hide = document.createElement("button");
	hide.type = "button";
	hide.className = "connect-hide";
	hide.textContent = "Hide token";
	hide.setAttribute("aria-label", "Hide token");
	hide.hidden = true;
	controls.append(reveal, hide);

	const line = document.createElement("p");
	line.className = "field-hint connect-line";
	line.setAttribute("aria-live", "polite");

	element.append(status, pathRow, tokenRow, controls, line);
	host.append(element);

	const pairing = createPairing({
		host: element,
		call: (name) => call(name),
		crust: globalThis.window?.crust,
		copy: (text, button, tip) => copy(text, button, tip),
		warn: (text) => void (line.textContent = text),
	});

	async function call(name) {
		const bridge = globalThis.window?.crust;
		if (typeof bridge?.invoke !== "function") return undefined;
		return await bridge.invoke(name);
	}

	async function copy(text, button, tip) {
		if (!text) return;
		let ok = false;
		try {
			if (!globalThis.navigator?.clipboard)
				throw new Error("clipboard unavailable");
			await globalThis.navigator.clipboard.writeText(text);
			ok = true;
		} catch {
			ok = false;
		}
		button.setAttribute(ok ? "data-copied" : "data-failed", "");
		tip.textContent = ok ? "Copied" : "Copy failed";
	}

	/** Hiding is destructive: clear the secret's text, not just its visibility. */
	function hideToken() {
		token.textContent = "";
		tokenRow.hidden = true;
		token.hidden = true;
		copyToken.hidden = true;
		hide.hidden = true;
		reveal.hidden = false;
		reveal.setAttribute("aria-expanded", "false");
		tokenTip.textContent = "";
	}

	function draw(state) {
		const enabled = state?.enabled === true;
		status.textContent = enabled
			? state.url
				? `Running at ${state.url}`
				: "Running"
			: "Off";
		const tokenPath =
			enabled && typeof state.tokenPath === "string" ? state.tokenPath : "";
		path.textContent = tokenPath || "—";
		copyPath.disabled = !tokenPath;
		if (!enabled) {
			hideToken();
			pairing.clear();
		}
	}

	async function revealToken() {
		reveal.disabled = true;
		try {
			const answer = await pairing.secretToken();
			token.textContent = answer;
			tokenRow.hidden = false;
			token.hidden = false;
			copyToken.hidden = false;
			hide.hidden = false;
			reveal.hidden = true;
			reveal.setAttribute("aria-expanded", "true");
			line.textContent = "";
		} catch (error) {
			line.textContent = `Could not read the server token. ${message(error)}`;
		} finally {
			reveal.disabled = false;
		}
	}

	async function refresh() {
		try {
			const state = await call("server.status");
			if (state && typeof state === "object") {
				draw(state);
				await pairing.update(state);
			}
		} catch (error) {
			line.textContent = `Could not read the server status. ${message(error)}`;
		}
	}

	reveal.addEventListener("click", () => void revealToken());
	hide.addEventListener("click", hideToken);
	copyPath.addEventListener(
		"click",
		() => void copy(path.textContent, copyPath, pathTip),
	);
	copyToken.addEventListener(
		"click",
		() => void copy(token.textContent, copyToken, tokenTip),
	);
	toggle?.addEventListener?.("change", () => {
		line.textContent = "Applies on the next launch.";
	});

	const bridge = globalThis.window?.crust;
	if (typeof bridge?.invoke === "function") {
		void Promise.resolve(bridge.ready)
			.then(refresh)
			.catch(() => {});
	}
	return { element, refresh, draw, hideToken, call };
}
