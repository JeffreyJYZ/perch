/**
 * `testing.space: "own"` is what lets this harness measure while the owner works: every window
 * the probe opens lands on a Space no display shows, and a window on a non-current Space still
 * paints and captures. Without it the probe shares the owner's Space, a display switch stops the
 * webview compositing, the dump never lands, and the row reads as zero elements after a timeout.
 *
 * The refusal is the point. crust fails the launch rather than leaving a probe on the human's
 * Space, so a boot that cannot honour the option names the refusal and stops; it must never fall
 * back to the owner's Space, because that fallback is exactly the empty dump.
 */

/** The proof crust prints once per placed window, after the move already landed. */
export const SPACE_PLACED = /space\s+window \d+ on Space \d+, which no display shows/;

/** Every `testing.space` refusal crust raises (platform, target choice, or refused move). */
const SPACE_REFUSAL = /crust: testing\.space "own"[^|]*/;

const firstLine = (text: string, pattern: RegExp): string =>
	text
		.split("\n")
		.map((entry) => entry.trim())
		.find((entry) => pattern.test(entry)) ?? "";

/** The exact refusal crust logged, or "" when it placed every window instead. */
export function spaceRefusal(logText: string): string {
	return firstLine(logText, SPACE_REFUSAL);
}

/** The hidden-Space proof line, or "" when the log carries none. */
export function spacePlacement(logText: string): string {
	return firstLine(logText, SPACE_PLACED);
}

/**
 * One verdict per boot: the refusal first, then a missing proof once the app otherwise booted,
 * then "". `booted` gates the missing-proof case so a launch that failed earlier reports its own
 * cause rather than a second guess about the window it never created.
 */
export function spaceProblem(
	logText: string,
	booted: boolean,
	native = false,
	spaceOwned = false,
): string {
	const refusal = spaceRefusal(logText);
	if (refusal) return `space refused: ${refusal}`;
	if (native) return "";
	if (booted && !spaceOwned && !spacePlacement(logText))
		return "space not placed: no hidden-Space line for the probe window, so it may sit on the owner's Space";
	return "";
}

/** The probe config must ask for its own Space; a harness may not quietly measure the owner's. */
export type SpaceConfig = { testing?: { space?: string } };

export function assertOwnSpace(
	config: SpaceConfig,
	native?: boolean | { native?: boolean },
): void {
	const isNative = typeof native === "boolean" ? native : (native?.native ?? false);
	if (isNative) {
		const space = config.testing?.space;
		if (space !== undefined && space !== "own")
			throw new Error(
				`capture requires testing.space="own" or unset, got ${JSON.stringify(space)}`,
			);
		return;
	}
	if (config.testing?.space !== "own") {
		throw new Error(
			`capture requires testing.space="own", got ${JSON.stringify(config.testing?.space)}`,
		);
	}
}
