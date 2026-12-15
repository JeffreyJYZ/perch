// DOM construction for the embedded browser pane: one host, mounted on first open.
// Kept out of browser-pane.js so the load state machine stays under the file cap.
import { LOADED_COPY } from "./browser-pane.status.js";

const linked = new WeakSet();

export function linkStyles(doc) {
	if (!doc?.head || linked.has(doc)) return;
	linked.add(doc);
	const link = doc.createElement("link");
	link.rel = "stylesheet";
	link.setAttribute("rel", "stylesheet");
	link.setAttribute("href", "/ui/browser-pane.css");
	doc.head.appendChild(link);
}

/** Build the reserved rectangle and its status strip; the native surface is a sibling view. */
export function buildHost(doc, { initialUrl, origins: allowed, onGo, onClose, onRetry }) {
	linkStyles(doc);
	const host = doc.createElement("section");
	host.className = "browser-pane";
	host.id = "browser-pane";
	host.setAttribute("role", "region");
	host.setAttribute("aria-label", "Browser");

	const head = doc.createElement("div");
	head.className = "browser-head";
	const label = doc.createElement("label");
	label.className = "browser-label";
	label.textContent = "URL";
	label.htmlFor = "browser-url";
	const input = doc.createElement("input");
	input.id = "browser-url";
	input.className = "browser-url";
	input.type = "url";
	input.value = initialUrl;
	input.setAttribute("aria-describedby", "browser-origins");
	const go = doc.createElement("button");
	go.type = "button";
	go.className = "browser-go";
	go.textContent = "Go";
	const closeButton = doc.createElement("button");
	closeButton.type = "button";
	closeButton.className = "browser-close";
	closeButton.textContent = "Close";
	head.append(label, input, go, closeButton);

	const status = doc.createElement("span");
	status.className = "browser-status";
	status.setAttribute("role", "status");
	const error = doc.createElement("p");
	error.className = "browser-error";
	error.setAttribute("aria-live", "polite");
	const retry = doc.createElement("button");
	retry.type = "button";
	retry.className = "browser-retry";
	retry.textContent = "Retry";
	retry.hidden = true;

	// The native surface is drawn over this solid rectangle: no radius above it.
	const surface = doc.createElement("div");
	surface.className = "browser-surface";
	surface.setAttribute("aria-hidden", "true");
	const placeholder = doc.createElement("div");
	placeholder.className = "browser-placeholder";
	const placeholderName = doc.createElement("span");
	placeholderName.className = "browser-placeholder-name";
	const placeholderCopy = doc.createElement("span");
	placeholderCopy.className = "browser-placeholder-copy";
	placeholderCopy.textContent = LOADED_COPY;
	const placeholderLoading = doc.createElement("span");
	placeholderLoading.className = "browser-placeholder-loading";
	placeholder.append(placeholderName, placeholderCopy, placeholderLoading);
	surface.append(placeholder);

	// A designed empty viewport: one line of copy and one action that loads the
	// URL already in the bar (the preview default on a fresh pane).
	const empty = doc.createElement("div");
	empty.className = "browser-empty";
	empty.hidden = true;
	const emptyLine = doc.createElement("p");
	emptyLine.className = "browser-empty-line";
	emptyLine.textContent = "No page loaded yet. Enter an address to load a page.";
	const emptyAction = doc.createElement("button");
	emptyAction.type = "button";
	emptyAction.className = "browser-empty-action";
	emptyAction.textContent = "Load preview URL";
	emptyAction.addEventListener("click", () => {
		if (!input.value.trim()) input.value = initialUrl;
		onGo();
	});
	empty.append(emptyLine, emptyAction);
	const origins = doc.createElement("p");
	origins.id = "browser-origins";
	origins.className = "browser-origins";
	origins.textContent = `Allowed origins: ${allowed.join(", ")}`;
	host.append(head, status, error, retry, surface, empty, origins);

	const composer = doc.getElementById?.("composer");
	if (composer?.parentNode) composer.parentNode.insertBefore(host, composer);
	else doc.body?.append?.(host);

	go.addEventListener("click", onGo);
	closeButton.addEventListener("click", onClose);
	retry.addEventListener("click", onRetry);
	return { host, surface, input, status, error, retry, placeholder, placeholderName, placeholderCopy, placeholderLoading, empty, emptyAction };
}
