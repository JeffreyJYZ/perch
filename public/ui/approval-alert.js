// Permission-card alert. At the permission event seam, a null→object edge of
// `state.approval` (a card arriving) plays the low tone once and posts one OS
// notice only while the window is hidden — the same foreground-silent rule as a
// turn. A repeated card at the same seq is silent; answering clears the edge so
// the next card alerts again. Approval text never enters a notice beyond the
// tool name and the written label `Needs approval`.
import { createSound } from "./notify-sound.js";

const PREFIX = "perch — ";
const TITLE = "Needs approval";

export function createApprovalAlert({
	crust,
	visibility = () => globalThis.document?.visibilityState,
	warn = (line) => console.warn(line),
	sound = createSound({ warn }),
} = {}) {
	let active = false; // mirrors state.approval being non-null
	let lastSeq = null; // seq of the card that last alerted
	let warned = false;
	const warnOnce = (line) => {
		if (warned) return;
		warned = true;
		warn(line);
	};

	function wants(settings, key, fallback) {
		const value = settings?.[key];
		return typeof value === "boolean" ? value : fallback;
	}

	function onEvent(event, ctx) {
		if (event?.type === "permission") {
			const req = event.request;
			if (!req || typeof req !== "object") return;
			const arriving = !active; // null→object; object→object is not a new card
			active = true;
			const seq = event.seq;
			if (Number.isFinite(seq) && seq === lastSeq) return; // same card, no re-alert
			if (Number.isFinite(seq)) lastSeq = seq;
			if (!arriving) return;
			const settings = ctx?.state?.settings;
			if (wants(settings, "soundOnAsk", true)) sound.playAsk();
			if (visibility() === "visible") return;
			const tool = typeof req.tool === "string" && req.tool ? req.tool : "unknown";
			void Promise.resolve(
				crust?.invoke?.("notification", "notify", {
					title: `${PREFIX}${TITLE}`,
					body: `Tool: ${tool}`,
				}),
			).catch((error) => warnOnce(`notification failed: ${String(error?.message ?? error)}`));
			return;
		}
		if (event?.type === "permission-resolved") {
			active = false; // answered: the next card is a fresh null→object edge
		}
	}

	return {
		/** Drives the alert from the same event fold the turn notifier uses. */
		onEvent,
	};
}

/** Hook the approval alert where state folds events; reset-style changes never alert. */
export function mount(ctx, options = {}) {
	const alert = createApprovalAlert({ crust: globalThis.window?.crust, ...options });
	const state = ctx.state;
	if (state) {
		const applyEvents = state.applyEvents ?? (() => {});
		state.applyEvents = (events) => {
			for (const event of events ?? []) alert.onEvent(event, ctx);
			return applyEvents(events);
		};
		const apply = state.apply ?? (() => {});
		state.apply = (event) => {
			alert.onEvent(event, ctx);
			return apply(event);
		};
	}
	return alert;
}
