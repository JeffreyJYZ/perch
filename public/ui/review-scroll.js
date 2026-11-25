/** Fresh review mounts start at the top of both scroll boxes. DOM only. */
export function resetReviewScroll(doc) {
	const transcript = doc?.getElementById?.("transcript");
	const column = doc?.querySelector?.("main.main") ?? doc?.querySelector?.("main");
	if (transcript && typeof transcript.scrollTop === "number") transcript.scrollTop = 0;
	if (column && typeof column.scrollTop === "number") column.scrollTop = 0;
	return { transcript, column };
}
