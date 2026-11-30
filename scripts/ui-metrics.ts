/**
 * One headless pass: render the app's own page modules in the test DOM, read the
 * app's own CSS and font, and print measured values. No launch, no capture,
 * no focus change, no dependency. `bun scripts/ui-metrics.ts`.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { contrast, over, parseColor } from "./geometry-audit/color.ts";
import { number, read, resolveVars, ROOT, rule, tokens } from "./ui-metrics/css.ts";
import { chipWrap, monoAdvance, pickerHeight, sessionRow } from "./ui-metrics/layout.ts";
import { chipLabels, projectLabels, roleLabels, settingsNav, zoom } from "./ui-metrics/modules.ts";

const css = {
	tokens: read("public/ui/tokens.css"),
	extra: read("public/ui/tokens-extra.css"),
	chrome: read("public/ui/chrome-tokens.css"),
	style: read("public/style.css"),
	rail: read("public/ui/chrome-rail.css"),
	sub: read("public/ui/session-sub.css"),
	sidebar: read("public/ui/sidebar.css"),
	transcript: read("public/ui/transcript.css"),
	overlay: read("public/ui/overlay.css"),
	dialog: read("public/ui/dialog-chrome.css"),
	picker: read("public/ui/project-picker.css"),
};
const palette = tokens(css.tokens, css.extra, css.chrome, css.style, css.rail);
const fixed = (value: number, digits = 1) => value.toFixed(digits);
const resolved = (value: string, map: Map<string, string>) =>
	resolveVars(value.startsWith("--") ? `var(${value})` : value, map);
const rgb = (value: string, map: Map<string, string>) => parseColor(resolved(value, map))!;
const ratio = (fg: string, bg: string, map: Map<string, string>) => contrast(rgb(fg, map), rgb(bg, map));
const tinted = (fg: string, bg: string, map: Map<string, string>) =>
	contrast(rgb(fg, map), over(rgb(bg, map), rgb("--p-color-canvas", map)));

const labels = roleLabels();
const labelColor = rule(css.transcript, ".tr-label").color;
const assistantBg = "--bg-layer"; // .tr-assistant background (transcript.css)
const userBg = "--user-fill"; // .tr-user background (transcript.css); resolves to --p-base-user-fill
const roleRows = (["dark", "light"] as const).map((theme) => {
	const map = palette[theme];
	return `${theme}: ${labels.user} ${fixed(tinted(labelColor, userBg, map), 2)}:1 / ${labels.assistant} ${fixed(ratio(labelColor, assistantBg, map), 2)}:1`;
});
const faintRows = (["dark", "light"] as const).map((theme) => {
	const map = palette[theme];
	const value = resolved("--p-base-text-faint", map);
	return `${theme} ${value}: panel ${fixed(ratio("--p-base-text-faint", "--p-color-panel", map), 2)}:1, raised ${fixed(ratio("--p-base-text-faint", "--p-color-raised", map), 2)}:1`;
});
const chips = chipWrap(chipLabels(), palette.dark, css.rail, monoAdvance());
const project = projectLabels("~/dev/worktrees/perch-crust/capture-123-456");
const nav = settingsNav(["appearance", "extensions", "about"]);
const value = zoom();
const picker = pickerHeight(palette.dark, css.overlay, css.dialog, css.picker, css.style);
const rowDark = sessionRow(palette.dark, css.rail, css.sub, css.sidebar);
const rowLight = sessionRow(palette.light, css.rail, css.sub, css.sidebar);

const rights = chips.rows.map((item) => fixed(item.right)).join(", ");
const rowText = (name: string, metrics: typeof rowDark) =>
	`${name} ${fixed(metrics.height)} / ${fixed(metrics.content, 2)} / +${fixed(metrics.headroom, 2)}`;
const arithmetic = [
	`head ${fixed(picker.head)} + rule ${fixed(picker.headRule)} + copy ${fixed(picker.copy)} + gap ${fixed(picker.gap)}`,
	`+ hint ${fixed(picker.hint)} + empty inset ${fixed(picker.emptyPad)} + action gap ${fixed(picker.actionGap)}`,
	`+ action ${fixed(picker.action)} + body inset ${fixed(picker.bodyInset)} + borders ${fixed(picker.borders)}`,
].join(" ");

const table = [
	["#", "item", "measured value", "arithmetic / source"],
	["1", "chip wrap", `${chips.rowCount} rows; rights ${rights}; contentRight ${fixed(chips.contentRight)}; minGap ${fixed(chips.minGap)}px`, `rail ${fixed(number("--p-rail-width", palette.dark))} - 2x${fixed(number(rule(css.rail, ".app .session-view").padding.split(/\s+/)[1], palette.dark))}; font ${fixed(chips.font)}; advance ${monoAdvance().toFixed(3)}em; tracking ${fixed(chips.tracking, 2)}px; gap ${fixed(chips.minGap)}px`],
	["2", "role labels", roleRows.join(" | "), `.tr-label var(--p-fg-3); assistant --bg-layer; user accent-soft on canvas`],
	["3", "legacy faint", faintRows.join(" | "), `--p-base-text-faint -> --p-fg-3 -> --p-color-text-3; panel/raised ramp tokens`],
	["4", "project label", `rail "${project.rail}"; header "${project.header}"`, `worktreeName("~/dev/worktrees/perch-crust/capture-123-456")`],
	["5", "settings nav", nav.map((entry) => `${entry.section} -> ${entry.label}`).join("; "), `aria-current on .settings-index-link after state.set("settingsSection", ...)`],
	["6", "zoom", `"${value.value}" (root ${value.root})`, `createPageZoom(...).mount().mountSettingsRow() -> [data-page-zoom-value]`],
	["7", "picker panel", `${fixed(picker.total)}px`, arithmetic],
	["8", "session row", `${rowText("dark", rowDark)} | ${rowText("light", rowLight)}`, `row height = --p-row-md + --p-space-4; title 13px x 1.2 + sub 11px x 1; border ${fixed(rowDark.border)}px each side`],
];
const widths = table[0].map((_, col) => Math.max(...table.map((row) => row[col].length)));
const format = (row: string[]) => row.map((cell, col) => cell.padEnd(widths[col])).join("  ");
const rendered = [format(table[0]), widths.map((width) => "-".repeat(width)).join("  "), ...table.slice(1).map(format)].join("\n");
console.log(`\n${rendered}\n`);

const commit = Bun.spawnSync(["git", "rev-parse", "--short", "HEAD"], { cwd: ROOT, stdout: "pipe" }).stdout.toString().trim();
const docPath = join(ROOT, "docs", "design", "ui-metrics.md");
const notes = (() => {
	try {
		const previous = readFileSync(docPath, "utf8");
		const at = previous.indexOf("## What numbers cannot express");
		return at < 0 ? "" : previous.slice(at);
	} catch {
		return "";
	}
})();
const doc = `# UI metrics — headless pass\n\nCommit \`${commit}\` · \`bun scripts/ui-metrics.ts\` · no app launch, no capture, no focus change. Every value below was computed by that script from the app's own modules, CSS tokens and SF Mono's advance table; none was typed into this file.\n\n\`\`\`text\n${rendered}\n\`\`\`\n\n${notes}`;
writeFileSync(docPath, doc, "utf8");
console.log(`report docs/design/ui-metrics.md at ${commit}`);
