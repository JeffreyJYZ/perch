/**
 * E2E probe for two visible controls no capture surface reaches: the debug
 * bar chevron (`.debug-chevron` in `.debug-bar-head`) and the home panel's
 * "Reopen last closed" row (`.home-reopen`).
 *
 * Run under the crust test harness with the probe config (`testing.
 * activation: "none"`, `testing.space: "own"`), so no focus is taken:
 *
 *   HOME=$(mktemp -d) PERCH_SEED_SESSION=transcript \
 *     crust test e2e/visible-controls.ts --config crust.probe.config.ts --seconds 120
 *
 * The seed env is the capture harness's own seam (src/seed.ts): it copies the
 * committed fixture into the session store under the throwaway HOME and parks
 * the same `session.select` the rail uses, so the probe starts with one real
 * open tab and an empty recently-closed stack. Not named `*.test.ts`, so
 * `bun test` never runs it as a unit test. A failed check is recorded, not
 * thrown past the rest, so one run reports both controls; exit 1 on any fail.
 */
import { connectTestApp } from "crust/test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

type Query = {
	exists: boolean;
	visible: boolean;
	rect: { x: number; y: number; width: number; height: number };
	text: string;
	value: string | null;
	attributes: Record<string, string>;
};

const meta = JSON.parse(
	readFileSync(join(import.meta.dir, "..", "src", "fixtures", "transcript.meta.json"), "utf8"),
) as { id: string; title: string };
const SEEDED = meta.id;
const TAB = `.tab[data-tab-id="${SEEDED}"]`;
const HOME_ROW = `.home-session[data-session-id="${SEEDED}"]`;
const CHEVRON = ".debug-bar-head .debug-chevron";
const REOPEN = ".home-reopen";
const failures: string[] = [];
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const fact = (name: string, value: unknown) => console.log(`fact ${name} ${JSON.stringify(value)}`);
const nonzero = (r: Query["rect"]) => r.width > 0 && r.height > 0;
const hitbox = (r: Query["rect"]) => r.width >= 28 && r.height >= 28;
const selected = (q: Query) => q.exists && q.attributes["aria-selected"] === "true";

function check(label: string, ok: boolean, detail: string): void {
	console.log(`${ok ? "PASS" : "FAIL"} ${label}: ${detail}`);
	if (!ok) failures.push(`${label}: ${detail}`);
}

const app = await connectTestApp();
const query = async (selector: string): Promise<Query> => (await app.query(selector)) as unknown as Query;

async function waitFor(label: string, selector: string, pred: (q: Query) => boolean, ms = 15_000): Promise<Query> {
	const until = Date.now() + ms;
	let last: Query | null = null;
	while (Date.now() < until) {
		last = await query(selector);
		if (pred(last)) return last;
		await sleep(200);
	}
	throw new Error(`timed out waiting for ${label} (${selector}); last=${JSON.stringify(last)}`);
}

const seededActive = () => waitFor("seeded tab selected", TAB, selected, 20_000);
const closeByChord = () => app.key("w", { modifiers: { meta: true } });
const homeShowing = () => waitFor("home host visible", "#home-host", (q) => q.visible);

try {
	const tab0 = await seededActive();
	const title0 = await query("#session-title");
	fact("boot.tab", tab0.attributes);
	fact("boot.title", title0.text);
	check("boot seeded tab active", selected(tab0), JSON.stringify(tab0.attributes));
	check("boot seeded title", title0.text === meta.title, `title=${JSON.stringify(title0.text)}`);

	// Home with no closed tabs: the reopen row must not exist.
	await app.click("#home-open");
	const home0 = await homeShowing();
	const row0 = await query(REOPEN);
	const closed0 = await query(".home-closed-row");
	fact("home.zero-closed", { hostVisible: home0.visible, reopenExists: row0.exists, closedRowExists: closed0.exists });
	check("home shows with zero closed tabs", home0.visible, "home host visible after #home-open");
	check("no reopen row with zero closed tabs", !row0.exists, `exists=${row0.exists}`);

	// Back into the session via its home row, then close its tab (Cmd+W).
	await app.click(HOME_ROW);
	await seededActive();
	await closeByChord();
	await homeShowing();
	const row1 = await waitFor("reopen row after close", REOPEN, (q) => q.exists);
	const tabGone = await query(TAB);
	const closed1 = await query(".home-closed-row");
	fact("home.one-closed.reopen-row", { exists: row1.exists, visible: row1.visible, rect: row1.rect, text: row1.text, "aria-label": row1.attributes["aria-label"] ?? null });
	fact("home.one-closed", { tabExists: tabGone.exists, closedRowText: closed1.text });
	check("reopen row exists with one closed tab", row1.exists, `exists=${row1.exists}`);
	check("reopen row visible, nonzero rect", row1.visible && nonzero(row1.rect), `visible=${row1.visible} rect=${JSON.stringify(row1.rect)}`);
	check("reopen row accessible name", row1.attributes["aria-label"] === "Reopen last closed", `aria-label=${JSON.stringify(row1.attributes["aria-label"])}`);
	check("closed tab left the strip", !tabGone.exists, `tab exists=${tabGone.exists}`);

	// Chord control: Cmd+Shift+T reopens the same tab. The row's click calls
	// the same ctx.command("tab.reopen"), so matching this is the requirement.
	await app.key("t", { modifiers: { meta: true, shift: true } });
	const tabChord = await seededActive();
	fact("chord.reopened-tab", tabChord.attributes);
	check("chord reopens the seeded tab", tabChord.attributes["data-tab-id"] === SEEDED, `data-tab-id=${tabChord.attributes["data-tab-id"]}`);

	// Close again, then click the row itself.
	await closeByChord();
	await homeShowing();
	const row2 = await waitFor("reopen row after second close", REOPEN, (q) => q.exists && q.visible);
	fact("home.second-close.reopen-row", { exists: row2.exists, visible: row2.visible, rect: row2.rect });
	await app.click(REOPEN);
	const tabRow = await seededActive();
	const titleRow = await query("#session-title");
	const homeAfter = await query("#home-host");
	const rowAfter = await query(REOPEN);
	fact("row.reopened-tab", { attributes: tabRow.attributes, title: titleRow.text, homeVisible: homeAfter.visible, reopenRowExists: rowAfter.exists });
	check("row click reopens the seeded tab", tabRow.attributes["data-tab-id"] === SEEDED && selected(tabRow), `data-tab-id=${tabRow.attributes["data-tab-id"]} aria-selected=${tabRow.attributes["aria-selected"]}`);
	check("row click restores the seeded title", titleRow.text === meta.title, `title=${JSON.stringify(titleRow.text)}`);
	check("home hidden after row reopen", !homeAfter.visible, `home visible=${homeAfter.visible}`);
	check("reopen row gone after row reopen", !rowAfter.exists, `exists=${rowAfter.exists}`);

	// Debug bar, initial state: never opened, so nothing from it paints.
	const hostInitial = await query("#debug-host");
	const chevInitial = await query(CHEVRON);
	fact("debug.initial", { host: { visible: hostInitial.visible, rect: hostInitial.rect }, chevron: { exists: chevInitial.exists, visible: chevInitial.visible, rect: chevInitial.rect, "aria-expanded": chevInitial.attributes["aria-expanded"] ?? null } });
	check("debug host zero height before first open", hostInitial.rect.height === 0, `host rect=${JSON.stringify(hostInitial.rect)}`);
	check("chevron not visible before first open", chevInitial.exists && !chevInitial.visible && chevInitial.rect.height === 0, `visible=${chevInitial.visible} rect=${JSON.stringify(chevInitial.rect)}`);
	check("chevron aria-expanded=false before first open", chevInitial.attributes["aria-expanded"] === "false", `aria-expanded=${JSON.stringify(chevInitial.attributes["aria-expanded"])}`);

	// Debug bar: Cmd+Shift+D opens it (keys-actions "debug" case calls
	// controls.debug.toggle()); the chevron is the visible control under test.
	await app.key("d", { modifiers: { meta: true, shift: true } });
	const chevOpen = await waitFor("chevron visible in head", CHEVRON, (q) => q.exists && q.visible);
	const barOpen = await query(".debug-bar");
	fact("debug.open.chevron", { visible: chevOpen.visible, rect: chevOpen.rect, text: chevOpen.text, "aria-label": chevOpen.attributes["aria-label"] ?? null, "aria-expanded": chevOpen.attributes["aria-expanded"] ?? null });
	fact("debug.open.bar", { visible: barOpen.visible, rect: barOpen.rect, hidden: barOpen.attributes["hidden"] ?? null });
	check("chevron is in the debug bar head", chevOpen.exists, `${CHEVRON} exists=${chevOpen.exists}`);
	check("chevron nonzero rect when open", nonzero(chevOpen.rect), `rect=${JSON.stringify(chevOpen.rect)}`);
	check("chevron hit box at least 28x28 when open", hitbox(chevOpen.rect), `rect=${JSON.stringify(chevOpen.rect)}`);
	check("chevron accessible name", chevOpen.attributes["aria-label"] === "Collapse debug log", `aria-label=${JSON.stringify(chevOpen.attributes["aria-label"])}`);
	check("chevron aria-expanded=true when open", chevOpen.attributes["aria-expanded"] === "true", `aria-expanded=${JSON.stringify(chevOpen.attributes["aria-expanded"])}`);
	check("debug bar visible when open", barOpen.visible, `visible=${barOpen.visible}`);
	await app.click(CHEVRON);
	const barCollapsed = await waitFor("debug bar collapsed", ".debug-bar", (q) => q.exists && !q.visible);
	const chevCollapsed = await query(CHEVRON);
	fact("debug.collapsed", { bar: { visible: barCollapsed.visible, hidden: barCollapsed.attributes["hidden"] ?? null }, chevron: { visible: chevCollapsed.visible, rect: chevCollapsed.rect, "aria-expanded": chevCollapsed.attributes["aria-expanded"] ?? null } });
	check("chevron click collapses the debug bar", !barCollapsed.visible, `bar visible=${barCollapsed.visible}`);
	check("chevron aria-expanded=false when collapsed", chevCollapsed.attributes["aria-expanded"] === "false", `aria-expanded=${JSON.stringify(chevCollapsed.attributes["aria-expanded"])}`);
	check("chevron aria-label when collapsed", chevCollapsed.attributes["aria-label"] === "Expand debug log", `aria-label=${JSON.stringify(chevCollapsed.attributes["aria-label"])}`);
	check("chevron stays visible when collapsed, so a user can expand again", chevCollapsed.visible && nonzero(chevCollapsed.rect), `visible=${chevCollapsed.visible} rect=${JSON.stringify(chevCollapsed.rect)}`);
	check("chevron hit box at least 28x28 when collapsed", hitbox(chevCollapsed.rect), `rect=${JSON.stringify(chevCollapsed.rect)}`);

	// The chevron stayed visible when collapsed, so this click is the user's
	// own path back: it must re-expand the bar.
	const synthetic = await app.click(CHEVRON);
	const barSynth = await waitFor("debug bar expanded again", ".debug-bar", (q) => q.exists && q.visible);
	const chevSynth = await query(CHEVRON);
	fact("debug.synthetic-second-click", { click: synthetic, barVisible: barSynth.visible, chevron: { visible: chevSynth.visible, rect: chevSynth.rect, "aria-expanded": chevSynth.attributes["aria-expanded"] ?? null } });
	check("chevron click expands the debug bar again", barSynth.visible && chevSynth.visible, `bar visible=${barSynth.visible} chevron visible=${chevSynth.visible}`);
	check("chevron aria-expanded=true after re-expand", chevSynth.attributes["aria-expanded"] === "true", `aria-expanded=${JSON.stringify(chevSynth.attributes["aria-expanded"])}`);
} catch (error) {
	const detail = error instanceof Error ? error.message : String(error);
	console.error(`probe error: ${detail}`);
	failures.push(detail);
} finally {
	app.close();
}

if (failures.length) {
	console.log(`RESULT FAIL ${failures.length} check(s)`);
	for (const failure of failures) console.log(`FAIL ${failure}`);
	process.exit(1);
}
console.log("RESULT PASS");
process.exit(0);
