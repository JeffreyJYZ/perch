/**
 * Hover / state audit. Renders the real `public/` page in the preview harness, moves the browser's
 * own pointer over every visible interactive element, and writes the measured delta to
 * `docs/design/hover-report.md`. No app launch, no OS pointer, no focus change.
 *
 *   bun scripts/hover-audit.ts
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { Cdp, agent, ensurePreview, launch, sessionName } from "./hover-audit/browser.ts";
import { type Capture, collectScript, readScript } from "./hover-audit/capture.ts";
import {
	focusScript,
	hoverPointScript,
	prepareScript,
	restoreScript,
	settleScript,
	themeScript,
} from "./hover-audit/scripts.ts";
import { type FocusResult, classify, diffProps } from "./hover-audit/verdict.ts";
import { type ThemeReport, type ThemedFinding, isDefect, nonOk, printSummary, render } from "./hover-audit/report.ts";
import { FOCUS_PROPS, THEMES, type Theme } from "./hover-audit/selectors.ts";
import { SURFACES, openSurface } from "./hover-audit/surfaces.ts";

const ROOT = resolve(import.meta.dir, "..");
const REPORT = join(ROOT, "docs", "design", "hover-report.md");
const NEUTRAL = { x: 1438, y: 1 };

function exemption(finding: ThemedFinding): string | undefined {
	if (finding.verdict !== "no-hover") return;
	if (finding.active) return "active state is already shown; hover is intentionally suppressed";
	if (finding.role === "log") return "scroll container (role=log); pointer feedback is not a state";
	return;
}

async function neutral(cdp: Cdp): Promise<void> {
	await cdp.hover(NEUTRAL.x, NEUTRAL.y);
	await cdp.eval(settleScript);
}

async function auditTheme(cdp: Cdp, session: string, theme: Theme): Promise<ThemeReport> {
	const findings: ThemedFinding[] = [];
	const opened: string[] = [];
	let total = 0;
	let skipped = 0;
	for (const surface of SURFACES) {
		agent(["reload"], session);
		agent(["wait", "--text", "Fix poll cursor after reload"], session);
		const applied = await cdp.eval<{ before: string; after: string; theme: string }>(themeScript(theme));
		if (applied.theme !== theme) throw new Error(`theme stayed ${applied.theme}, wanted ${theme} on ${surface.name}`);
		if (applied.after === "rgba(0, 0, 0, 0)" || applied.after === "transparent") {
			throw new Error(`theme did not paint on ${surface.name}: ${applied.after}`);
		}
		console.log(`audit ${theme}/${surface.name}`);
		await neutral(cdp);
		await cdp.eval(prepareScript);
		if (!(await openSurface(cdp, surface))) continue;
		opened.push(surface.name);
		const page = await cdp.eval<{ theme: string; total: number; skipped: number; elements: Capture[] }>(
			collectScript(surface.root),
		);
		total += page.total;
		skipped += page.skipped;
		for (const before of page.elements) {
			const point = await cdp.eval<{ x: number; y: number } | null>(hoverPointScript(before.id));
			if (!point) {
				skipped++;
				continue;
			}
			await cdp.hover(point.x, point.y);
			await cdp.eval(settleScript);
			const after = await cdp.eval<Pick<Capture, "own" | "pseudo" | "nodes"> | null>(readScript(before.id));
			if (!after) {
				skipped++;
				continue;
			}
			let result = classify(before, after);
			let focus: FocusResult | undefined;
			if (before.textEntry) {
				const raw = await cdp.eval<{ before: string[]; after: string[]; focused: boolean; visible: boolean } | null>(
					focusScript(before.id),
				);
				if (raw) {
					const delta = diffProps(raw.before, raw.after, FOCUS_PROPS);
					focus = { ...raw, delta };
					if (result.verdict === "no-hover" && delta.length && raw.visible) {
						result = {
							verdict: "focus-only",
							reason: `no hover paint; focus-visible changes ${delta.map((item) => item.prop).join(", ")}`,
							ownDelta: result.ownDelta,
							changes: result.changes,
						};
					} else if (result.verdict === "no-hover") {
						result = {
							verdict: "no-hover",
							reason: "no hover paint and no focus-visible change",
							ownDelta: result.ownDelta,
							changes: result.changes,
						};
					}
				}
			}
			const finding: ThemedFinding = { ...before, ...result, theme, surface: surface.name, ...(focus ? { focus } : {}) };
			const note = exemption(finding);
			if (note) {
				finding.verdict = "ok";
				finding.exempt = note;
			}
			findings.push(finding);
		}
	}
	await cdp.eval(restoreScript);
	return { theme, total, skipped, opened, findings };
}

const session = sessionName();
const preview = await ensurePreview();
let cdp: Cdp | undefined;
try {
	launch(session);
	cdp = await Cdp.connect(agent(["get", "cdp-url"], session));
	await cdp.reducedMotion();
	const reports: ThemeReport[] = [];
	for (const theme of THEMES) reports.push(await auditTheme(cdp, session, theme));
	mkdirSync(join(ROOT, "docs", "design"), { recursive: true });
	const commit = Bun.spawnSync(["git", "rev-parse", "--short", "HEAD"], { cwd: ROOT, stdout: "pipe" }).stdout.toString().trim();
	writeFileSync(REPORT, render({ commit, reports }), "utf8");
	printSummary(reports);
	console.log(`report docs/design/hover-report.md at ${commit}`);
	for (const report of reports) {
		for (const finding of report.findings.filter(isDefect)) {
			console.log(`${report.theme}/${finding.surface} · ${finding.tag}.${finding.cls} "${finding.label}" — ${finding.verdict}: ${finding.reason}`);
		}
	}
	process.exitCode = nonOk(reports) ? 1 : 0;
} finally {
	cdp?.close();
	try {
		agent(["close"], session);
	} catch {}
	preview.stop();
}
