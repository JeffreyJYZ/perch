// Schedule lane: a small panel over the page's schedule command. Reuses the jobs-panel classes
// so it needs no new CSS. Refresh follows the same event subscription and slow tick as jobs.js.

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
	const el = document.createElement("section");
	el.className = "jobs-panel schedule-panel";
	el.setAttribute("aria-label", "Scheduled prompts");
	const head = document.createElement("div");
	head.className = "jobs-head";
	head.textContent = "Scheduled";
	const list = document.createElement("div");
	list.className = "jobs-list";
	el.append(head, list);
	if (root) root.appendChild(el);

	let stopped = false;
	let busy = false;
	let timer = null;

	async function cancel(id) {
		await ctx.invoke("schedule", { op: "cancel", id });
		await refresh();
	}

	async function refresh() {
		if (stopped || busy) return;
		busy = true;
		try {
			const answer = await ctx.invoke("schedule", { op: "list" });
			if (stopped) return;
			const all = Array.isArray(answer?.entries) ? answer.entries : [];
			el.hidden = all.length === 0;
			list.replaceChildren(...all.map((entry) => row(entry, cancel)));
			head.textContent = `Scheduled (${all.length})`;
		} finally {
			busy = false;
		}
	}

	const unsubscribe = ctx.subscribe((keys) => {
		if (keys.includes("items") || keys.includes("turn") || keys.includes("schedule")) void refresh();
	});
	if (typeof globalThis.setInterval === "function") {
		timer = globalThis.setInterval(() => void refresh(), REFRESH_MS);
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
