// Self-mounting right-hand review pane. It wraps the transcript in a flex row so
// the pane sits beside it at 240px while the composer stays full width below both.
// One `diff {id}` ask per open and per session switch, plus the comments for those
// files and one read-only repo check; a refusal is the backend's own sentence.
import { keysInclude } from "./state-keys.js";
import { ensureReviewStyles } from "./review-skin.js";
import { drawEmpty } from "./review-empty.js";
import { resetReviewScroll } from "./review-scroll.js";
import {
	buildGitControl,
	buildPane,
	drawFiles,
	drawLine,
	EMPTY_LINE,
	LOADING_LINE,
	NO_FILES_REASON,
	NO_SESSION_LINE,
} from "./review-pane-core.js";

const linked = new WeakSet();

function linkStyles(doc) {
	if (!doc?.head || linked.has(doc)) return;
	linked.add(doc);
	const link = doc.createElement("link");
	link.setAttribute("rel", "stylesheet");
	link.setAttribute("href", "/ui/review-pane.css");
	doc.head.appendChild(link);
	// The wave 93i/109 sheet loads second, so its token values override the old
	// review-pane.css rules without editing that tracked sheet.
	ensureReviewStyles(doc);
}

/** Move the transcript into a new flex row and put the pane beside it. Reversible. */
function wrapTranscript(doc, host) {
	const transcript = doc.getElementById?.("transcript");
	const parent = transcript?.parentNode ?? transcript?.parent;
	if (!parent) {
		if (typeof doc.body?.append === "function") doc.body.append(host);
		else doc.body?.appendChild?.(host);
		return { restore: () => host.remove?.() };
	}
	const row = doc.createElement("div");
	row.className = "review-row";
	parent.insertBefore(row, transcript);
	row.appendChild(transcript);
	row.appendChild(host);
	return {
		restore() {
			parent.insertBefore(transcript, row);
			row.remove?.();
		},
	};
}

export function createReviewPane({ ctx, doc = globalThis.document } = {}) {
	let view = null;
	let mounting = null;
	let visible = false;
	let ticket = 0;
	let listening = false;
	let lastId = null;
	let gitControl = null;
	let repo = null;

	function ensure() {
		if (view) return view;
		linkStyles(doc);
		view = buildPane(doc);
		mounting = wrapTranscript(doc, view.host);
		view.close.addEventListener("click", () => close());
		gitControl = buildGitControl(doc, () => confirmInit());
		gitControl.host.hidden = true;
		view.host.append(gitControl.host);
		return view;
	}

	function listen() {
		if (listening || typeof ctx?.subscribe !== "function") return;
		listening = true;
		ctx.subscribe((keys) => {
			if (!visible || !keysInclude(keys, "activeId")) return;
			const id = ctx?.state?.get?.("activeId") ?? null;
			if (id === lastId) return;
			gitControl?.disarm(); // a confirmation belongs to one session only
			void refresh();
		});
	}

	async function invoke(name, args) { return await ctx?.invoke?.(name, args); }

	async function addComment(id, path, text) {
		const answer = await invoke("review.comments", { id, path, op: "add", text });
		if (!answer || answer.ok === false || !Array.isArray(answer.comments))
			throw new Error(String(answer?.reason ?? "review.comments refused"));
		return answer.comments;
	}

	async function confirmInit() {
		const id = ctx?.state?.get?.("activeId") ?? null;
		if (!id) return;
		try { await invoke("git.init", { id }); } catch { /* refusal redrawn by refresh */ }
		await refresh();
	}

	async function refresh() {
		if (!visible) return;
		const pane = ensure();
		const id = ctx?.state?.get?.("activeId") ?? null;
		lastId = id;
		const mine = ++ticket;
		// No session is an empty state: say so without a request or red diagnostic.
		if (id == null) {
			drawEmpty(doc, pane.list, "rp-nosession", NO_SESSION_LINE, () => ctx?.invoke?.("session.new", {}));
			return;
		}
		drawLine(doc, pane.list, "rp-loading", LOADING_LINE);
		let answer;
		try {
			answer = await invoke("diff", { id });
		} catch (error) {
			answer = { ok: false, reason: error?.message ? String(error.message) : String(error) };
		}
		if (!visible || mine !== ticket) return;
		if (answer && answer.ok === false) {
			const reason = String(answer.reason ?? "diff refused");
			const none = reason === NO_FILES_REASON;
			if (none) drawEmpty(doc, pane.list, "rp-empty", EMPTY_LINE, () => ctx?.invoke?.("session.new", {}));
			else drawLine(doc, pane.list, "rp-refusal", reason);
			return;
		}
		// The app bridge swallows a thrown refusal into a note and answers undefined.
		// Never call that an empty diff: the pane says it refused instead.
		if (answer === undefined) {
			drawLine(doc, pane.list, "rp-refusal", "diff refused");
			return;
		}
		const files = Array.isArray(answer?.files) ? answer.files : [];
		const status = await invoke("git.status", { id }).catch(() => null);
		if (!visible || mine !== ticket) return;
		repo = status?.ok === true && typeof status.repo === "boolean" ? status.repo : null;
		if (gitControl) gitControl.host.hidden = repo !== false;
		const listed = await Promise.all(
			files.map(
				async (file) =>
					await invoke("review.comments", {
						id,
						path: String(file?.path ?? ""),
						op: "list",
					}).catch(() => null),
			),
		);
		if (!visible || mine !== ticket) return;
		const comments = {};
		files.forEach((file, index) => {
			const path = String(file?.path ?? "");
			comments[path] = Array.isArray(listed[index]?.comments) ? listed[index].comments : [];
		});
		if (!files.length) drawLine(doc, pane.list, "rp-empty", EMPTY_LINE);
		else {
			drawFiles(doc, pane.list, files, {
				comments,
				onAdd: (path, text) => addComment(id, path, text),
			});
		}
	}

	async function show() {
		if (visible) return;
		visible = true;
		ensure();
		listen();
		resetReviewScroll(doc);
		await refresh();
		resetReviewScroll(doc); // the grid change must not leave a scroll offset
	}

	function close() {
		if (!visible) return;
		visible = false;
		ticket += 1; // an in-flight answer from the old session is ignored
		lastId = null;
		repo = null;
		gitControl = null;
		if (!view) return;
		mounting?.restore?.();
		view.host.remove?.();
		view = null;
		mounting = null;
	}

	return {
		open: show,
		close,
		toggle: () => {
			if (visible) close();
			else void show();
			return true;
		},
		isOpen: () => visible,
	};
}
