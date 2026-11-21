// Schedule lane: a small panel over the page's schedule command. Reuses the jobs-panel classes
// so it needs no new CSS. Refresh follows the same event subscription and slow tick as jobs.js.
import { failureSentence, mountPanelError } from "./panel-error.js";
import { keysInclude } from "./state-keys.js";

const REFRESH_MS = 1500;

export function dueLabel(entry, now = Date.now()) {
	const ms = Math.max(0, entry.dueAt - now);
	if (ms < 60_000) return "due now";
	if (ms < 3_600_000) return `in ${Math.round(ms / 60_000)}m`;
	if (ms < 86_400_000) return `in ${Math.round(ms / 3_600_000)}h`;
	return `in ${Math.round(ms / 86_400_000)}d`;
}

function row(entry, cancel) {
	const line = document.createElement("div");
	line.className = "job-row schedule-row";
	const label = document.createElement("span");
	label.className = "job-label";
	label.textContent = `${dueLabel(entry)} · ${entry.prompt}`;
	line.append(label);
	const stop = document.createElement("button");
	stop.type = "button";
	stop.className = "job-stop schedule-cancel";
	stop.textContent = "Cancel";
	stop.setAttribute("data-schedule", entry.id);
	stop.addEventListener("click", async () => {
		await cancel(entry.id);
	});
	line.append(stop);
	return line;
}

export function mount(root, ctx) {
	// Closed until the chip or mod+j opens the dock; refresh still fills the hidden
	// host so the scheduled chip keeps counting.
	if (root) root.hidden = true;
	const el = document.createElement("section");
	el.className = "jobs-panel schedule-panel";
	el.setAttribute("aria-label", "Scheduled prompts");
	const head = document.createElement("div");
	head.className = "jobs-head";
	head.textContent = "Scheduled";
	const list = document.createElement("div");
	list.className = "jobs-list";
	el.append(head, list);
	const error = mountPanelError(el);
	if (root) root.appendChild(el);

	let stopped = false;
	let busy = false;
	let timer = null;
	let failed = false;
	const onFailure = (sentence) => {
		failed = true;
		error.show(sentence);
		el.hidden = false;
	};

	async function cancel(id) {
		error.clear();
		failed = false;
		try {
			const answer = await ctx.invoke("schedule", { op: "cancel", id }, { quiet: true, onFailure });
			if (stopped || failed) return;
			if (answer !== undefined) await refresh();
		} catch (cause) {
			if (!stopped) onFailure(failureSentence("schedule", cause));
		}
	}

	async function refresh() {
		if (stopped || busy) return;
		busy = true;
		failed = false;
		try {
			const answer = await ctx.invoke("schedule", { op: "list" }, { quiet: true, onFailure });
			if (stopped || failed) return;
			error.clear();
			const all = Array.isArray(answer?.entries) ? answer.entries : [];
			el.hidden = all.length === 0;
			list.replaceChildren(...all.map((entry) => row(entry, cancel)));
			head.textContent = `${all.length} scheduled`;
		} catch (cause) {
			if (!stopped) onFailure(failureSentence("schedule", cause));
		} finally {
			busy = false;
		}
	}

	const unsubscribe = ctx.subscribe((keys) => {
		if (keysInclude(keys, "items") || keysInclude(keys, "turn") || keysInclude(keys, "schedule")) {
			error.clear();
			void refresh();
		}
	});
	if (typeof globalThis.setInterval === "function") {
		timer = globalThis.setInterval(() => {
			if (!error.refused) void refresh();
		}, REFRESH_MS);
		if (typeof timer?.unref === "function") timer.unref();
	}

	function stop() {
		stopped = true;
		if (timer !== null && typeof globalThis.clearInterval === "function") {
			globalThis.clearInterval(timer);
		}
		unsubscribe?.();
	}

	void refresh();
	return { refresh, stop, element: el };
}
