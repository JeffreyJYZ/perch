// Jobs lane: a small panel over the process-wide job registry. Refreshed on the page's event
// stream (any transcript or turn change) plus a slow tick so a job that finishes between turns
// still updates. Stop sends the backend's own kill command; no local process state lives here.
import { failureSentence, mountPanelError } from "./panel-error.js";
import { keysInclude } from "./state-keys.js";

const REFRESH_MS = 1500;

function row(job, kill) {
	const line = document.createElement("div");
	line.className = "job-row";
	const label = document.createElement("span");
	label.className = "job-label";
	const status = job.running ? "running" : `exit ${job.exitCode ?? "?"}`;
	label.textContent = job.command + (job.running ? "" : ` · ${status}`);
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

/**
 * The one dock state is the hosts' `hidden` flag: closed hides both hosts, open
 * shows both. Each panel keeps its own rows and order because only the hosts are
 * touched; the counts come from the heads the refresh still draws. The mod+j chord
 * and the activity chip both come through here. `controls.dockOpen` mirrors the
 * state for callers that keep the object, but is never read back.
 */
export function toggleDock(controls) {
	const doc = globalThis.document;
	const jobs = controls?.jobsHost ?? doc?.getElementById?.("jobs-host");
	const schedule = controls?.scheduleHost ?? doc?.getElementById?.("schedule-host");
	if (!jobs && !schedule) return false;
	const hide = !(jobs?.hidden || schedule?.hidden);
	if (jobs) jobs.hidden = hide;
	if (schedule) schedule.hidden = hide;
	if (controls) controls.dockOpen = !hide;
	return hide;
}

export function mount(root, ctx) {
	// The dock starts closed. Refresh still draws rows and the head into the hidden
	// host, so the chip reports the count without opening the detail view.
	if (root) root.hidden = true;
	const el = document.createElement("section");
	el.className = "jobs-panel";
	el.setAttribute("aria-label", "Background jobs");
	const head = document.createElement("div");
	head.className = "jobs-head";
	head.textContent = "Jobs";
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

	async function kill(id) {
		error.clear();
		failed = false;
		try {
			const answer = await ctx.invoke("jobs", { op: "kill", id }, { quiet: true, onFailure });
			if (stopped || failed) return;
			if (answer !== undefined) await refresh();
		} catch (cause) {
			if (!stopped) onFailure(failureSentence("jobs", cause));
		}
	}

	async function refresh() {
		if (stopped || busy) return;
		busy = true;
		failed = false;
		try {
			const answer = await ctx.invoke("jobs", { op: "list" }, { quiet: true, onFailure });
			if (stopped || failed) return;
			error.clear();
			const all = Array.isArray(answer?.jobs) ? answer.jobs : [];
			el.hidden = all.length === 0;
			list.replaceChildren(...all.map((job) => row(job, kill)));
			head.textContent = `${all.filter((job) => job.running).length} running`;
		} catch (cause) {
			if (!stopped) onFailure(failureSentence("jobs", cause));
		} finally {
			busy = false;
		}
	}

	const unsubscribe = ctx.subscribe((keys) => {
		if (keysInclude(keys, "items") || keysInclude(keys, "turn") || keysInclude(keys, "jobs")) {
			error.clear(); // an event is permission to try once more
			void refresh();
		}
	});
	if (typeof globalThis.setInterval === "function") {
		// A refusal stops the 1.5 s tick; only an event or a user action restarts it.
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
