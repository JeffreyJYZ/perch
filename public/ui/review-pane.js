// Self-mounting right-hand review pane. It wraps the transcript in a flex row so
// the pane sits beside it at 240px while the composer stays full width below both.
// One `diff {id}` ask per open and per session switch, plus the comments for those
// files and one read-only repo check; a refusal is the backend's own sentence.
import { keysInclude } from "./state-keys.js";
import { trackOverflow } from "./palette-rows.js";
import { drawEmpty } from "./review-empty.js";
import { resetReviewScroll } from "./review-scroll.js";
import { linkStyles, wrapTranscript } from "./review-pane-mount.js";
import { applyHeldExpand, clearHeldExpand, expandFirstFile } from "./review-pane-expand.js";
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

const DIFF_SCROLLS = "rp-diff-scrolls";

/** Walk by class so the hook works in WebKit and the page-unit DOM stub alike. */
function diffBlocks(node, out = []) {
	for (const kid of [...(node?.children ?? [])]) {
		if (kid.classList?.contains?.("tr-diff")) out.push(kid);
		else diffBlocks(kid, out);
	}
	return out;
}

/**
 * The palette's edge mark, applied to each sideways diff. The measurement stays
 * in trackOverflow(), so one idea of "more content" covers both directions.
 * A scroll or a file disclosure re-measures; a line that fits keeps the mark off.
 */
export function watchDiffOverflow(list) {
	for (const block of diffBlocks(list)) {
		const mark = () => trackOverflow(block, DIFF_SCROLLS, "inline");
		block.addEventListener?.("scroll", mark);
		mark();
	}
	for (const row of [...(list?.children ?? [])]) {
		if (!row.classList?.contains?.("rp-file")) continue;
		row.addEventListener?.("toggle", () => {
			for (const block of diffBlocks(row)) trackOverflow(block, DIFF_SCROLLS, "inline");
		});
	}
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
			drawFiles(doc, pane.list, files, { comments, onAdd: (path, text) => addComment(id, path, text) });
			applyHeldExpand(pane.list);
			watchDiffOverflow(pane.list);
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
		clearHeldExpand();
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
		expandFirst: () => expandFirstFile(view?.list),
		toggle: () => {
			if (visible) close();
			else void show();
			return true;
		},
		isOpen: () => visible,
	};
}
