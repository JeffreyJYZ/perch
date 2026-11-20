// Jobs lane: a small panel over the process-wide job registry. Refreshed on the page's event
// stream (any transcript or turn change) plus a slow tick so a job that finishes between turns
// still updates. Stop sends the backend's own kill command; no local process state lives here.

const REFRESH_MS = 1500;

function row(job, kill) {
	const line = document.createElement("div");
	line.className = "job-row";
	const label = document.createElement("span");
	label.className = "job-label";
	const status = job.running ? "running" : `exit ${job.exitCode ?? "?"}`;
	label.textContent = `${job.id} · ${job.command} · ${status}`;
	line.append(label);
	if (job.running) {
		const stop = document.createElement("button");
		stop.type = "button";
		stop.className = "job-stop";
		stop.textContent = "Stop";
		stop.setAttribute("data-job", job.id);
		stop.addEventListener("click", async () => {
			await kill(job.id);
		});
		line.append(stop);
	}
	return line;
}

export function mount(root, ctx) {
	const el = document.createElement("section");
	el.className = "jobs-panel";
	el.setAttribute("aria-label", "Background jobs");
	const head = document.createElement("div");
	head.className = "jobs-head";
	head.textContent = "Jobs";
	const list = document.createElement("div");
	list.className = "jobs-list";
	el.append(head, list);
	if (root) root.appendChild(el);

	let stopped = false;
	let busy = false;
	let timer = null;

	async function kill(id) {
		await ctx.invoke("jobs", { op: "kill", id });
		await refresh();
	}

	async function refresh() {
		if (stopped || busy) return;
		busy = true;
		try {
			const answer = await ctx.invoke("jobs", { op: "list" });
			if (stopped) return;
			const all = Array.isArray(answer?.jobs) ? answer.jobs : [];
			el.hidden = all.length === 0;
			list.replaceChildren(...all.map((job) => row(job, kill)));
			head.textContent = `Jobs (${all.filter((job) => job.running).length} running)`;
		} finally {
			busy = false;
		}
	}

	const unsubscribe = ctx.subscribe((keys) => {
		if (keys.includes("items") || keys.includes("turn") || keys.includes("jobs")) void refresh();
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
