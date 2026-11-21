// Banner, turn label and header text live here. A boot failure never reaches the
// banner: boot calls pass { boot: true } to invoke(), so only a transcript note
// is drawn. Turn and stream failures still set state.error and land in #banner.

const byId = (id) => document.getElementById(id);

export const ACTIVE_KEY = "perch-crust:active";

/** The only writer of the bottom status line. */
export function setBanner(text) {
	const banner = byId("banner");
	if (banner) banner.textContent = text ?? "";
}

export function mountStatus(ctx) {
	ctx.subscribe((keys) => {
		if (keys.includes("streamLine")) {
			const line = byId("stream-line");
			if (line) line.textContent = ctx.state.get("streamLine");
		}
		if (keys.includes("error")) setBanner(ctx.state.get("error") ?? "");
		if (keys.includes("turn")) {
			const running = ctx.state.get("turn") === "running";
			const label = byId("turn-state");
			if (label) {
				label.textContent = running ? "RUNNING" : "IDLE";
				label.dataset.running = String(running);
			}
		}
		if (keys.includes("activeId")) {
			try {
				sessionStorage.setItem(ACTIVE_KEY, ctx.state.get("activeId") ?? "");
			} catch {
				// Storage is a convenience, not a requirement.
			}
		}
		if (keys.includes("activeId") || keys.includes("sessions")) {
			const meta = (ctx.state.get("sessions") ?? []).find(
				(session) => session.id === ctx.state.get("activeId"),
			);
			const title = byId("session-title");
			const sub = byId("session-meta");
			if (title) title.textContent = meta?.title ?? "No session";
			// The onboarding panel owns the "choose a folder" sentence when there is no session;
			// repeating it in the header put the same instruction on screen twice.
			if (sub) sub.textContent = meta ? [meta.model, meta.worktree].filter(Boolean).join(" · ") : "";
		}
	});
}
