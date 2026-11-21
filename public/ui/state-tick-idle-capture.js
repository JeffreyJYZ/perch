// The turn-driven half of the capture-on-idle seam. Kept out of state-tick.js so the tick stays
// a mailbox drain; this owns only the arm→observe state machine, never a bridge call of its own.
export function createIdleCapture({ state, capture }) {
	let path = "";
	let sawRunning = false;
	let lastTurn = state?.get?.("turn") ?? "idle";

	return {
		arm(args) {
			path = typeof args?.path === "string" ? args.path : "";
		},
		observe(turn) {
			if (turn === "running") sawRunning = true;
			else if (turn === "idle" && lastTurn !== "idle" && sawRunning && path) {
				const armed = path;
				path = "";
				sawRunning = false;
				capture({ path: armed });
			}
			lastTurn = turn;
		},
	};
}
