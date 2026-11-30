// The last settings card has no card below it to push it past the scroll bottom.
// Without clearance it clamps low in the viewport while the nav still marks it,
// so the sticky band shows the card above it. Reserve exactly the missing travel:
// viewport height minus the last card's own height, measured on every layout.
// The rule names no section, so it holds whatever card is last. The clearance
// lands on the app's layout grid: round up, never down, so the card cannot fall
// short of the band by a pixel or three.

const GRID = 4;
const positive = (value) => (Number.isFinite(value) && value > 0 ? Math.ceil(value) : 0);

/**
 * @param {Element} container scroll port holding the settings form
 * @param {Element} lastCard last section root in DOM order, whatever it is
 * @returns {() => void} re-measure after layout or resize
 */
export function reserveTail(container, lastCard) {
	const apply = () => {
		if (!container?.style || !lastCard) return;
		const viewport = positive(Number(container.clientHeight));
		const card = positive(
			Number(lastCard.offsetHeight) || Number(lastCard.getBoundingClientRect?.().height),
		);
		const needed = viewport && card ? Math.ceil(Math.max(0, viewport - card) / GRID) * GRID : 0;
		if (needed > 0) container.style.paddingBottom = `${needed}px`;
		else delete container.style.paddingBottom;
	};
	apply();
	return apply;
}
