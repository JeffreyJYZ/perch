// Settings. The API key is write-only: show only whether one is stored, never its value.
import { mount as mountMcp } from "./mcp-pane.js";
import { mountSkills } from "./settings-skills.js";
import { mount as mountKeybinds } from "./keybinds-pane.js";
import { apply as applyTheme, DEFAULT_FONT, fontRefusal, FONT_MAX, FONT_MIN, setLocale } from "./theme.js";
import { mountModels, NO_LIST } from "./settings-models.js";
import { mountWorktrees } from "./settings-worktrees.js";
import { mountLocale } from "./settings-locale.js";
import { mountShell } from "./settings-shell.js";
import { mountNotifications } from "./settings-notifications.js";
import { mountTimeline } from "./settings-timeline.js";
import { mount as mountConnect } from "./connect-pane.js";
import { serverField } from "./server-field.js";
import { mountProvider } from "./provider-pane.js";
import { mount as mountPermissions } from "./permissions-pane.js";
import { mount as mountAbout } from "./about-pane.js";
import { mountWebSearch } from "./web-search-field.js";
import { mountAppearanceMotion } from "./settings-appearance-motion.js";
import { mountRailAppearance } from "./settings-appearance.js";
import { applyType, mountSettingsType } from "./settings-type.js";
import { createKeyGuard } from "./settings-key-guard.js";
import { mountIndex } from "./settings-index.js";

function msg(e) {
	if (e == null) return "request failed";
	return typeof e === "string" ? e : e.message || String(e);
}
export function mount(root, ctx) {
	const form = document.createElement("form");
	form.className = "settings";

	const guard = createKeyGuard(ctx);
	const provider = mountProvider(guard.providerCtx, () => act({ apiKey: "" }, "Settings: clear key failed"));
	const models = mountModels(guard.modelsCtx);
	const worktrees = mountWorktrees(ctx);
	const locale = mountLocale();
	const shell = mountShell();
	const notifications = mountNotifications();
	const timeline = mountTimeline();
	const appearance = mountRailAppearance(ctx);
	const motion = mountAppearanceMotion();
	const type = mountSettingsType();
	// One Appearance section: the rail group owns the heading, motion rides inside it.
	appearance.element.append(motion.element);
	const themeWrap = document.createElement("div");
	themeWrap.className = "field";
	const themeLabel = document.createElement("label");
	themeLabel.className = "field-label";
	themeLabel.textContent = "Theme";
	const theme = document.createElement("select");
	theme.className = "field-input";
	theme.setAttribute("aria-label", "Theme");
	for (const value of ["dark", "light"]) {
		const option = document.createElement("option");
		option.value = value;
		option.textContent = value;
		theme.append(option);
	}
	themeWrap.append(themeLabel, theme);

	const server = serverField();
	mountConnect(ctx, server.wrap, server.input);

	const fontWrap = document.createElement("div");
	fontWrap.className = "field";
	const fontLabel = document.createElement("label");
	fontLabel.className = "field-label";
	fontLabel.textContent = "Font size";
	const font = document.createElement("input");
	font.type = "number";
	font.min = String(FONT_MIN);
	font.max = String(FONT_MAX);
	font.step = "1";
	font.className = "field-input";
	font.setAttribute("aria-label", `Font size (${FONT_MIN}–${FONT_MAX})`);
	const fontHint = document.createElement("p");
	fontHint.className = "field-hint";
	fontHint.setAttribute("aria-live", "polite");
	fontWrap.append(fontLabel, font, fontHint);

	const permissions = mountPermissions();
	const webSearch = mountWebSearch();

	const note = document.createElement("p");
	note.className = "control-note";
	note.setAttribute("aria-live", "polite");
	const save = document.createElement("button");
	save.type = "submit";
	save.textContent = "Save settings";

	const keys = mountKeybinds(ctx);
	keys.element.id = "section-keybinds";
	const about = mountAbout(ctx);
	form.append(provider.element, models.element, worktrees.element, locale.element, shell.element, notifications.element, timeline.element, appearance.element, themeWrap, type.element, server.wrap, fontWrap, permissions.element, webSearch.element, keys.element, note, save);
	mountMcp(form, ctx);
	mountSkills(form, ctx);
	form.append(about.element); // About stays the last section in the pane.
	root.append(form);
	const index = mountIndex(form); // derived from the sections now present; safe on rebuild
	guard.attach(form, note);

	function render() {
		const s = ctx.state.settings;
		if (!s) return;
		guard.render(s);
		provider.render(s);
		models.render(s);
		worktrees.render();
		locale.render(s);
		shell.render(s);
		notifications.render(s);
		timeline.render(s);
		appearance.render(s);
		motion.render(s);
		type.render(s);
		if (document.activeElement !== theme) theme.value = s.theme === "light" ? "light" : "dark";
		if (document.activeElement !== server.input) server.input.checked = s.server === true;
		const size = Number(s.fontSize);
		if (document.activeElement !== font) {
			font.value = String(Number.isFinite(size) && size > 0 ? size : DEFAULT_FONT);
		}
		permissions.render(s);
		webSearch.render(s);
		// A Help menu row parks a section on the state bus; scroll once, then clear it so
		// reopening the same section still scrolls.
		const section = ctx.state?.get?.("settingsSection");
		if (section) {
			document.getElementById?.(`section-${section}`)?.scrollIntoView?.({ block: "start" });
			index.select(section);
			ctx.state?.set?.("settingsSection", "");
		}
	}

	function act(patch, fail, after) {
		note.textContent = "";
		try {
			void Promise.resolve(ctx.command("settings.save", patch))
				.then(() => {
					if (after) after();
				})
				.catch((e) => {
					note.textContent = fail + " — " + msg(e);
				});
		} catch (e) {
			note.textContent = fail + " — " + msg(e);
		}
	}

	function submit(ev) {
		ev.preventDefault();
		if (models.refusal()) {
			note.textContent = NO_LIST;
			return;
		}
		const baseUrl = provider.baseUrl();
		if (!baseUrl) {
			note.textContent = "Base URL: enter a URL.";
			return;
		}
		const model = models.readModel();
		const rawFont = font.value.trim();
		fontHint.textContent = fontRefusal(rawFont);
		const patch = {
			baseUrl,
			// A model is needed to send, not to save. model.list itself needs the key
			// this patch may store, so an empty model must never block the save.
			...(model ? { model } : {}),
			enabledModels: models.readEnabled(),
			locale: locale.read(),
			toolShell: shell.read(),
			...notifications.read(),
			...timeline.read(),
			...appearance.read(),
			...motion.read(),
			...type.read(),
			theme: theme.value === "light" ? "light" : "dark",
			server: server.input.checked === true,
			fontSize: rawFont, // "" clears; the store clamps and notes an out-of-range value
			keybinds: keys.read(),
			permissions: permissions.read(),
			searchEndpoint: webSearch.read(), // "" clears; the store refuses a non-URL
			// Ride along so an unrelated pane save cannot reset the rail's view. An
			// absent value is omitted entirely: presence means apply in the store.
			...(["all", "recent", "unread"].includes(ctx.state?.settings?.sessionView)
				? { sessionView: ctx.state.settings.sessionView }
				: {}),
			...provider.takeKey(), // empty field means "leave the stored key alone"
		};
		act(patch, "Settings: save failed", () => {
			const saved = ctx.state.settings;
			if (saved) {
				applyTheme(saved.theme, saved.fontSize);
				setLocale(saved.locale);
				applyType(saved);
			}
		});
		note.textContent = note.textContent || "Settings: saved.";
	}

	form.addEventListener("submit", submit);
	ctx.subscribe(render);
	render();
}
