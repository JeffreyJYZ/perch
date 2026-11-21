// `ctx.emit()` with no key list is a full redraw: `keys` is undefined, so a
// subscriber that calls `keys.includes(...)` throws. These two helpers own that rule.

export function isFullRedraw(keys) {
	return !Array.isArray(keys);
}

export function keysInclude(keys, key) {
	return Array.isArray(keys) && keys.includes(key);
}
