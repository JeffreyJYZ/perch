/** The small page scripts the driver runs around a capture. No state, no app imports. */
import { FOCUS_PROPS } from "./selectors.ts";

/** Focus a text field, read the focus-visible delta, then return focus to the page. */
export const focusScript = (id: number) => `(async () => {
	const el = document.querySelector('[data-hover-audit="${id}"]');
	if (!el) return null;
	const props = ${JSON.stringify(FOCUS_PROPS)};
	const read = () => props.map((prop) => getComputedStyle(el).getPropertyValue(prop));
	// A picker focuses its search field on open. Blur first or before and after are both focused.
	if (document.activeElement === el) el.blur();
	await new Promise((resolve) => requestAnimationFrame(() => resolve(true)));
	const before = read();
	el.focus({ preventScroll: true });
	const focused = document.activeElement === el;
	const visible = el.matches(':focus-visible');
	const after = read();
	el.blur();
	return { before, after, focused, visible };
})()`;

export const hoverPointScript = (id: number) => `(() => {
	const el = document.querySelector('[data-hover-audit="${id}"]');
	if (!el) return null;
	el.scrollIntoView({ block: "center", inline: "center" });
	const rect = el.getBoundingClientRect();
	return { x: Math.min(innerWidth - 2, Math.max(2, rect.x + rect.width / 2)), y: Math.min(innerHeight - 2, Math.max(2, rect.y + rect.height / 2)) };
})()`;

export const settleScript = `(async () => {
	const animations = document.getAnimations ? document.getAnimations() : [];
	await Promise.race([
		Promise.all(animations.map((animation) => animation.finished.catch(() => {}))),
		new Promise((resolve) => setTimeout(resolve, 400)),
	]);
	await new Promise((resolve) => requestAnimationFrame(() => resolve(true)));
	return true;
})()`;

export const themeScript = (theme: string) => `(() => {
	const before = getComputedStyle(document.body).backgroundColor;
	document.documentElement.dataset.theme = ${JSON.stringify(theme)};
	const after = getComputedStyle(document.body).backgroundColor;
	return { before, after, theme: document.documentElement.dataset.theme };
})()`;

/**
 * The transcript pins to its tail while `gap <= clientHeight`, so a short transcript snaps back
 * after `scrollIntoView` and the pointer lands on the wrong row. A 300px viewport makes the gap
 * larger than the view and unpins it for the pass; element styles are untouched.
 */
export const prepareScript = `(() => {
	const transcript = document.querySelector('.transcript');
	if (transcript) {
		transcript.style.maxHeight = '300px';
		transcript.style.height = '300px';
	}
	return true;
})()`;

export const restoreScript = `(() => {
	const transcript = document.querySelector('.transcript');
	if (transcript) {
		transcript.style.maxHeight = '';
		transcript.style.height = '';
	}
	return true;
})()`;
