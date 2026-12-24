// The loopback server block's live state. Status exposes only the port and the path; the token
// is read through the pairing controller and only ever lands in a link href or the clipboard.
import { createPairing } from "./pairing-link.js";
import { tokenRows } from "./connect-token-dom.js";

let nextId = 0;

function message(error) {
	if (error == null) return "request failed";
	return typeof error === "string" ? error : error.message || String(error);
}

/** Status, token path and a reveal-on-demand token, appended to the existing toggle block. */
export function mount(ctx, host, toggle, statusElement) {
	const id = `connect-token-${++nextId}`;
	const element = document.createElement("div");
	element.className = "connect-pane";

	const ownStatus = !statusElement;
	const status = statusElement ?? document.createElement("p");
	if (ownStatus) {
		status.className = "field-hint connect-status";
		status.setAttribute("aria-live", "polite");
		status.textContent = "Server: off";
		if (toggle) {
			status.id = `connect-state-${nextId}`;
			toggle.setAttribute("aria-describedby", status.id);
		}
	}

	const {
		pathRow,
		path,
		copyPath,
		pathTip,
		tokenRow,
		token,
		copyToken,
		tokenTip,
		controls,
		reveal,
		hide,
	} = tokenRows(id);

	const line = document.createElement("p");
	line.className = "field-hint connect-line";
	line.setAttribute("aria-live", "polite");

	// Unusable while the server is off: hidden until a status says otherwise, then
	// the status line explains why the token block is not on screen yet.
	pathRow.hidden = true;
	controls.hidden = true;

	if (ownStatus) element.append(status);
	element.append(pathRow, tokenRow, controls, line);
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

	const OFF_REASON = "Turn the server on to see its token.";

	function draw(state) {
		const enabled = state?.enabled === true;
		status.textContent = enabled
			? state.url
				? `Server: running at ${state.url}`
				: "Server: running"
			: "Server: off";
		const tokenPath =
			enabled && typeof state.tokenPath === "string" ? state.tokenPath : "";
		path.textContent = tokenPath || "—";
		copyPath.disabled = !tokenPath;
		pathRow.hidden = !enabled;
		controls.hidden = !enabled;
		if (!enabled) {
			hideToken();
			pairing.clear();
			line.textContent = OFF_REASON;
		} else if (line.textContent === OFF_REASON) {
			line.textContent = "";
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
