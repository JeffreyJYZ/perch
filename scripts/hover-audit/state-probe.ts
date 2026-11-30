/**
 * Pointer-state probe for the two hover fixes. Measures the reasoning disclosure and every rail
 * tab in rest, hover and press through the browser's own mouse and CDP, never a synthetic class.
 *
 *   bun scripts/hover-audit/state-probe.ts
 */
import { Cdp, agent, ensurePreview, launch, sessionName } from "./browser.ts";
import { settleScript, themeScript } from "./scripts.ts";
import { THEMES, type Theme } from "./selectors.ts";

const PROPS = ["color", "background-color", "background-image", "border-bottom-color", "border-color", "box-shadow", "transform", "font-weight"] as const;
type Style = Record<(typeof PROPS)[number], string>;
const NEUTRAL = { x: 1438, y: 1 };

const read = (cdp: Cdp, selector: string) =>
	cdp.eval<Style | null>(`(() => {
		const el = document.querySelector(${JSON.stringify(selector)});
		if (!el) return null;
		const cs = getComputedStyle(el);
		const out = {};
		for (const prop of ${JSON.stringify(PROPS)}) out[prop] = cs.getPropertyValue(prop);
		return out;
	})()`);

const summaryColor = (cdp: Cdp) =>
	cdp.eval<string | null>(`(() => {
		const el = document.querySelector('.tr-reasoning > summary');
		return el ? getComputedStyle(el).color : null;
	})()`);

const point = (cdp: Cdp, selector: string) =>
	cdp.eval<{ x: number; y: number } | null>(`(() => {
		const el = document.querySelector(${JSON.stringify(selector)});
		if (!el) return null;
		el.scrollIntoView({ block: "center", inline: "center" });
		const rect = el.getBoundingClientRect();
		return { x: Math.min(innerWidth - 2, Math.max(2, rect.x + rect.width / 2)), y: Math.min(innerHeight - 2, Math.max(2, rect.y + rect.height / 2)) };
	})()`);

const alpha = (color: string) => {
	if (color === "transparent") return 0;
	const bits = color.match(/rgba?\(([^)]+)\)/)?.[1].split(",").map((part) => part.trim());
	return bits && bits.length > 3 ? Number(bits[3]) : 1;
};

const changed = (before: Style, after: Style) =>
	PROPS.filter((prop) => before[prop] !== after[prop]).map((prop) => `${prop} ${before[prop]} -> ${after[prop]}`);

function painted(label: string, style: Style): string[] {
	return alpha(style["background-color"]) > 0 || style["background-image"] !== "none" ? [`${label} paints ${style["background-color"]} / ${style["background-image"]}`] : [];
}

async function setTheme(cdp: Cdp, session: string, theme: Theme): Promise<void> {
	agent(["reload"], session);
	agent(["wait", "--text", "Fix poll cursor after reload"], session);
	const applied = await cdp.eval<{ theme: string }>(themeScript(theme));
	if (applied.theme !== theme) throw new Error(`theme stayed ${applied.theme}, wanted ${theme}`);
	await cdp.hover(NEUTRAL.x, NEUTRAL.y);
	await cdp.eval(settleScript);
}

async function probe(cdp: Cdp, session: string): Promise<string[]> {
	const failures: string[] = [];
	for (const theme of THEMES) {
		await setTheme(cdp, session, theme);
		const tabCount = await cdp.eval<number>(`document.querySelectorAll('#rail-tabs .rail-tab').length`);
		const activeIndex = await cdp.eval<number>(`[...document.querySelectorAll('#rail-tabs .rail-tab')].findIndex((el) => el.classList.contains('is-active'))`);
		const tab: Style[] = [];
		const hovered: Style[] = [];
		const pressed: Style[] = [];
		const order = [activeIndex, ...Array.from({ length: tabCount }, (_, i) => i).filter((i) => i !== activeIndex)];
		for (const i of order) {
			const selector = `#rail-tabs .rail-tab:nth-child(${i + 1})`;
			tab.push((await read(cdp, selector))!);
			const at = await point(cdp, selector);
			if (!at) throw new Error(`no rail tab ${i}`);
			await cdp.hover(at.x, at.y);
			await cdp.eval(settleScript);
			hovered.push((await read(cdp, selector))!);
			await cdp.press(at.x, at.y);
			await cdp.eval(settleScript);
			pressed.push((await read(cdp, selector))!);
			await cdp.release(at.x, at.y);
			await cdp.hover(NEUTRAL.x, NEUTRAL.y);
			await cdp.eval(settleScript);
		}
		for (let i = 0; i < tabCount; i++) {
			const name = `${theme} rail tab ${i}`;
			for (const [state, style] of [["rest", tab[i]], ["hover", hovered[i]], ["press", pressed[i]]] as const) {
				failures.push(...painted(`${name} ${state}`, style));
			}
			if (!changed(tab[i], hovered[i]).length) failures.push(`${name} has no hover delta`);
			if (!changed(tab[i], pressed[i]).some((line) => /^(transform|box-shadow) /.test(line))) failures.push(`${name} has no press delta`);
		}
		console.log(`${theme} active rail tab rest -> hover: ${changed(tab[activeIndex], hovered[activeIndex]).join(" · ") || "none"}`);
		console.log(`${theme} active rail tab rest -> press: ${changed(tab[activeIndex], pressed[activeIndex]).join(" · ") || "none"}`);

		await setTheme(cdp, session, theme);
		const rest = (await read(cdp, ".tr-reasoning"))!;
		const restLabel = await summaryColor(cdp);
		const at = await point(cdp, ".tr-reasoning");
		if (!at) throw new Error("no reasoning row");
		await cdp.hover(at.x, at.y);
		await cdp.eval(settleScript);
		const hover = (await read(cdp, ".tr-reasoning"))!;
		const hoverLabel = await summaryColor(cdp);
		console.log(`${theme} reasoning row rest -> hover: ${changed(rest, hover).join(" · ") || "none"}`);
		console.log(`${theme} reasoning summary rest -> hover: color ${restLabel} -> ${hoverLabel}`);
		if (!changed(rest, hover).length && restLabel === hoverLabel) failures.push(`${theme} reasoning row has no hover delta`);
	}
	return failures;
}

const session = sessionName();
const preview = await ensurePreview();
let cdp: Cdp | undefined;
try {
	launch(session);
	cdp = await Cdp.connect(agent(["get", "cdp-url"], session));
	const failures = await probe(cdp, session);
	for (const failure of failures) console.log(`FAIL ${failure}`);
	console.log(failures.length ? `state probe: ${failures.length} failure(s)` : "state probe: all rail states transparent, every tab responds");
	process.exitCode = failures.length ? 1 : 0;
} finally {
	cdp?.close();
	try {
		agent(["close"], session);
	} catch {}
	preview.stop();
}
