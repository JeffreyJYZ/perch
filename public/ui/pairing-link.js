// Pairing link for a running loopback server. The token lives in the href and in Copy,
// never as visible text: the preview stays masked so a glance cannot read the secret.
const MASK = "••••";

function message(error) {
	if (error == null) return "request failed";
	return typeof error === "string" ? error : error.message || String(error);
}

/** The deep link. The URL is shown verbatim; the token is encoded so '&' or '=' survive. */
export function pairingLink(url, token) {
	return `perch://connect?url=${url}&token=${encodeURIComponent(token)}`;
}

/** What the pane shows: the URL readable, the token replaced by a fixed mask. */
export function maskedPreview(url) {
	return `perch://connect?url=${url}&token=${MASK}`;
}

/**
 * Pairing block controller. The token is fetched once and cached; it only ever lands in
 * the link's href or the clipboard. `clear()` removes the block so an off server draws
 * nothing and drops the cached secret.
 */
export function createPairing({ host, call, crust, copy, warn }) {
	let current = "";
	let secret = null;
	const element = document.createElement("section");
	element.className = "pairing-link";

	const heading = document.createElement("div");
	heading.className = "about-label pairing-heading";
	heading.textContent = "Connection";

	const urlRow = document.createElement("div");
	urlRow.className = "connect-row pairing-url-row";
	const urlLabel = document.createElement("span");
	urlLabel.className = "about-label";
	urlLabel.textContent = "URL";
	const urlValue = document.createElement("span");
	urlValue.className = "about-value pairing-url";
	urlRow.append(urlLabel, urlValue);

	const linkRow = document.createElement("div");
	linkRow.className = "connect-row pairing-link-row";
	const linkLabel = document.createElement("span");
	linkLabel.className = "about-label";
	linkLabel.textContent = "Pairing link";
	const preview = document.createElement("a");
	preview.className = "about-value pairing-preview";
	linkRow.append(linkLabel, preview);

	const controls = document.createElement("div");
	controls.className = "connect-controls pairing-controls";
	const copyLink = document.createElement("button");
	copyLink.type = "button";
	copyLink.className = "about-copy-button pairing-copy";
	copyLink.textContent = "Copy link";
	const tip = document.createElement("span");
	tip.className = "copy-tip";
	tip.setAttribute("role", "status");
	const openLink = document.createElement("button");
	openLink.type = "button";
	openLink.className = "connect-open pairing-open";
	openLink.textContent = "Open link";
	controls.append(copyLink, tip, openLink);

	element.append(heading, urlRow, linkRow, controls);

	/** One fetch, shared with the Reveal flow so the secret is not read twice. */
	async function secretToken() {
		if (secret) return secret;
		const answer = await call("server.token");
		if (!answer || answer.ok === false || typeof answer.token !== "string") {
			throw new Error("the server is not running");
		}
		secret = answer.token;
		return secret;
	}

	copyLink.addEventListener("click", () => {
		if (current) copy(current, copyLink, tip);
	});
	openLink.addEventListener("click", () => {
		if (!current) return;
		void Promise.resolve()
			.then(() => crust?.invoke("opener", "openUrl", { url: current }))
			.catch((error) => {
				warn?.(`opener.openUrl refused: ${message(error)}`);
			});
	});

	async function update(status) {
		if (
			status?.enabled !== true ||
			typeof status.url !== "string" ||
			!status.url
		)
			return clear();
		try {
			const token = await secretToken();
			current = pairingLink(status.url, token);
			urlValue.textContent = status.url;
			// The href carries the secret; the text never does.
			preview.textContent = maskedPreview(status.url);
			preview.setAttribute("href", current);
			if (!element.parent) host.append(element);
		} catch {
			clear();
		}
	}

	function clear() {
		current = "";
		secret = null;
		urlValue.textContent = "";
		preview.textContent = "";
		preview.removeAttribute("href");
		element.remove();
	}

	return { element, update, clear, secretToken };
}
