// About. Every value comes from the backend's `about.get`, which reads app.info() once and
// settings once; no identity, path or version string is duplicated in page code.
const FIELDS = [
	["name", "Name"],
	["version", "Version"],
	["id", "App id"],
	["crustVersion", "crust version"],
	["model", "Model"],
];
const COPY_FIELDS = [
	["dataDir", "Data directory", "Copy data directory"],
	["logPath", "Log path", "Copy log path"],
];
/** Values that are filesystem paths: they break at `/`, never inside a segment. */
const PATH_FIELDS = new Set(["dataDir", "logPath"]);
const CONTRIBUTORS = "JeffreyJYZ";
const LICENCE = "No licence file in this repository. Check the project README for terms.";
const THIRD_PARTY_TAIL = "(MIT) and the Bun runtime (MIT)";

/** The crust version is the one about.get returned; a missing one is dropped, never "undefined". */
function thirdParty(version) {
	const suffix = version == null || version === "" ? "" : ` ${version}`;
	return `crust${suffix} ${THIRD_PARTY_TAIL}`;
}

const timers = new WeakMap();
let lastMessage = "";

function failure(error) {
	if (error == null) return "request failed";
	return typeof error === "string" ? error : error.message || String(error);
}

/** Copy feedback is visible and announced from the same bubble, outside the button. */
async function copyText(text, button, tip) {
	if (!text) return;
	let ok = true;
	try {
		await navigator.clipboard.writeText(text);
	} catch {
		ok = false;
	}
	const pending = timers.get(button);
	if (pending) clearTimeout(pending);
	button.removeAttribute("data-copied");
	button.removeAttribute("data-failed");
	let message = ok ? "Copied" : "Copy failed";
	if (message === lastMessage) message += "\u00a0"; // VoiceOver skips an identical repeat.
	lastMessage = message;
	button.setAttribute(ok ? "data-copied" : "data-failed", "");
	tip.textContent = message;
	timers.set(
		button,
		setTimeout(() => {
			button.removeAttribute("data-copied");
			button.removeAttribute("data-failed");
			tip.textContent = "";
		}, 2000),
	);
}

export function mount(ctx) {
	const element = document.createElement("section");
	element.className = "field about";
	element.id = "section-about";
	const title = document.createElement("h3");
	title.className = "field-label eyebrow about-title";
	title.textContent = "About";
	element.append(title);

	const values = new Map();
	const row = (label, key, cls = "about-row") => {
		const wrap = document.createElement("div");
		wrap.className = cls;
		const name = document.createElement("span");
		name.className = "about-label";
		name.textContent = label;
		const value = document.createElement("span");
		value.className = "about-value";
		value.textContent = "—";
		wrap.append(name, value);
		values.set(key, value);
		return { wrap, value };
	};

	for (const [key, label] of FIELDS) element.append(row(label, key).wrap);
	for (const [key, label, aria] of COPY_FIELDS) {
		const { wrap, value } = row(label, key, "about-row about-copy");
		const button = document.createElement("button");
		button.type = "button";
		button.className = "about-copy-button";
		button.textContent = "Copy";
		button.setAttribute("aria-label", aria);
		const tip = document.createElement("span");
		tip.className = "copy-tip";
		tip.setAttribute("role", "status");
		// The exact value lives in an attribute: textContent may be split into pieces for line breaks.
		button.addEventListener("click", () =>
			void copyText(value.getAttribute?.("data-copy") ?? value.textContent, button, tip),
		);
		wrap.append(button, tip);
		element.append(wrap);
	}

	const contributors = row("Contributors", "contributors", "about-row about-contributors");
	contributors.value.textContent = CONTRIBUTORS;
	element.append(contributors.wrap);
	const thirdPartyRow = row("Third-party", "thirdParty", "about-row about-third-party");
	element.append(thirdPartyRow.wrap);
	const licence = row("Licence", "licence", "about-row about-licence");
	licence.value.textContent = LICENCE;
	element.append(licence.wrap);

	const line = document.createElement("p");
	line.className = "field-hint about-line";
	line.setAttribute("aria-live", "polite");
	element.append(line);

	/** A path breaks at its separators, never mid-word: `<wbr>` adds a soft break, not text. */
	function drawPath(value, text) {
		value.replaceChildren();
		value.setAttribute?.("data-copy", text);
		const parts = text.split("/");
		parts.forEach((part, index) => {
			if (part) value.append(document.createTextNode(part));
			if (index < parts.length - 1) {
				value.append(document.createTextNode("/"));
				value.append(document.createElement("wbr"));
			}
		});
	}

	function draw(info) {
		for (const [key] of [...FIELDS, ...COPY_FIELDS]) {
			const value = values.get(key);
			const next = info[key];
			if (!value) continue;
			const text = next == null || next === "" ? "—" : String(next);
			if (PATH_FIELDS.has(key)) drawPath(value, text);
			else value.textContent = text;
		}
		thirdPartyRow.value.textContent = thirdParty(info.crustVersion);
	}

	async function refresh() {
		const bridge = globalThis.window?.crust;
		if (!bridge?.invoke) return;
		try {
			const info = await bridge.invoke("about.get");
			if (info && typeof info === "object") draw(info);
		} catch (error) {
			line.textContent = `about.get refused: ${failure(error)}`;
		}
	}

	let lastSection = "";
	function render() {
		const section = ctx.state?.get?.("settingsSection") ?? "";
		if (section === "about" && lastSection !== "about") void refresh();
		lastSection = section;
	}
	ctx.subscribe?.(render);
	// The bridge may still be booting when settings mounts; wait for ready, not a guess.
	const bridge = globalThis.window?.crust;
	if (bridge?.invoke) void Promise.resolve(bridge.ready).then(refresh).catch(() => {});
	return { element, refresh, draw, render };
}
