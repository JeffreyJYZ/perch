// Self-mounting right-hand review pane. It wraps the transcript in a flex row so
// the pane sits beside it at 240px while the composer stays full width below both.
// One `diff {id}` ask per open and per session switch; a refusal is the backend's
// own sentence, and the diff text is drawn by review-pane-core.js via tint().
import { buildPane, drawFiles, drawLine, EMPTY_LINE, LOADING_LINE } from "./review-pane-core.js";

const linked = new WeakSet();

function linkStyles(doc) {
	if (!doc?.head || linked.has(doc)) return;
	linked.add(doc);
	const link = doc.createElement("link");
	link.rel = "stylesheet";
	link.setAttribute("rel", "stylesheet");
	link.setAttribute("href", "/ui/review-pane.css");
	doc.head.appendChild(link);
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

	function ensure() {
		if (view) return view;
		linkStyles(doc);
		view = buildPane(doc);
		mounting = wrapTranscript(doc, view.host);
		view.close.addEventListener("click", () => close());
		return view;
	}

	function listen() {
		if (listening || typeof ctx?.subscribe !== "function") return;
		listening = true;
		ctx.subscribe((keys) => {
			if (!visible || !keys.includes("activeId")) return;
			const id = ctx?.state?.get?.("activeId") ?? null;
			if (id === lastId) return;
			void refresh();
		});
	}

	async function refresh() {
		if (!visible) return;
		const pane = ensure();
		const id = ctx?.state?.get?.("activeId") ?? null;
		lastId = id;
		const mine = ++ticket;
		drawLine(doc, pane.list, "rp-loading", LOADING_LINE);
		let answer;
		try {
			answer = await ctx?.invoke?.("diff", { id });
		} catch (error) {
			answer = { ok: false, reason: error?.message ? String(error.message) : String(error) };
		}
		if (!visible || mine !== ticket) return;
		if (answer && answer.ok === false) {
			drawLine(doc, pane.list, "rp-refusal", String(answer.reason ?? "diff refused"));
			return;
		}
		// The app bridge swallows a thrown refusal into a note and answers undefined.
		// Never call that an empty diff: the pane says it refused instead.
		if (answer === undefined) {
			drawLine(doc, pane.list, "rp-refusal", "diff refused");
			return;
		}
		const files = Array.isArray(answer?.files) ? answer.files : [];
		if (!files.length) drawLine(doc, pane.list, "rp-empty", EMPTY_LINE);
		else drawFiles(doc, pane.list, files);
	}

	function show() {
		if (visible) return;
		visible = true;
		ensure();
		listen();
		void refresh();
	}

	function close() {
		if (!visible) return;
		visible = false;
		ticket += 1; // an in-flight answer from the old session is ignored
		lastId = null;
		if (!view) return;
		mounting?.restore?.();
		view.host.remove?.();
		view = null;
		mounting = null;
	}

	return { open: show, close, toggle: () => (visible ? close() : show()), isOpen: () => visible };
}
