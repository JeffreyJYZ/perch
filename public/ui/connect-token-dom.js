// The connect pane's two label/value/action rows and its reveal controls. Markup only:
// the pane owns state, pairing and clipboard behaviour, so this file stays small.

/** Build the token-path row, the hidden token row and the Reveal/Hide controls. */
export function tokenRows(id) {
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

	return {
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
	};
}
