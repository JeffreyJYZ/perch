// Small, safe markdown renderer for untrusted model and tool text.
// Builds DOM nodes only — never innerHTML. Deliberate subset:
//   bold **x**, inline code `x`, fenced code blocks, lists, links.
// Everything else (headings, italics, tables, images, raw HTML, ...) stays literal text.

function addText(parent, text) {
	if (text) parent.appendChild(document.createTextNode(text));
}

// Links only to http(s); a javascript:/data: URL degrades to literal text.
function safeUrl(url) {
	try {
		const u = new URL(url, "about:blank");
		return u.protocol === "http:" || u.protocol === "https:" ? url : null;
	} catch {
		return null;
	}
}

// A fresh regex per call so recursion (bold/link inner text) keeps its own cursor.
function inline(parent, text) {
	const re = /(`[^`]+`|\*\*[^*]+\*\*|\[[^\]]+\]\([^)\s]+\))/g;
	let last = 0;
	let m;
	while ((m = re.exec(text))) {
		addText(parent, text.slice(last, m.index));
		const tok = m[0];
		if (tok[0] === "`") {
			const code = document.createElement("code");
			code.textContent = tok.slice(1, -1);
			parent.appendChild(code);
		} else if (tok.startsWith("**")) {
			const strong = document.createElement("strong");
			inline(strong, tok.slice(2, -2));
			parent.appendChild(strong);
		} else {
			const link = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(tok);
			const href = link && safeUrl(link[2]);
			if (href) {
				const a = document.createElement("a");
				a.href = href;
				a.rel = "noopener noreferrer";
				a.target = "_blank";
				inline(a, link[1]);
				parent.appendChild(a);
			} else {
				addText(parent, tok);
			}
		}
		last = m.index + tok.length;
	}
	addText(parent, text.slice(last));
}

const FENCE = /^\s*```\s*([\w+#.-]*)\s*$/;
const UL = /^\s*[-*+]\s+(.*)$/;
const OL = /^\s*\d+\.\s+(.*)$/;

// Returns an array of block nodes; caller decides how to insert them.
export function markdownNodes(text) {
	const out = [];
	const lines = String(text ?? "").split("\n");
	let i = 0;
	while (i < lines.length) {
		const fence = FENCE.exec(lines[i]);
		if (fence) {
			const lang = fence[1] || "";
			const buf = [];
			i++;
			while (i < lines.length && !FENCE.test(lines[i])) buf.push(lines[i++]);
			if (i < lines.length) i++; // consume closing fence
			const pre = document.createElement("pre");
			const code = document.createElement("code");
			if (lang) code.className = "lang-" + lang.replace(/[^a-z0-9+#.-]/gi, "");
			code.textContent = buf.join("\n");
			pre.appendChild(code);
			out.push(pre);
			continue;
		}
		const ordered = OL.test(lines[i]);
		if (ordered || UL.test(lines[i])) {
			const re = ordered ? OL : UL;
			const list = document.createElement(ordered ? "ol" : "ul");
			while (i < lines.length) {
				const m = re.exec(lines[i]);
				if (!m) break;
				const li = document.createElement("li");
				inline(li, m[1]);
				list.appendChild(li);
				i++;
			}
			out.push(list);
			continue;
		}
		const buf = [];
		while (i < lines.length && !FENCE.test(lines[i]) && !UL.test(lines[i]) && !OL.test(lines[i])) {
			buf.push(lines[i++]);
		}
		const p = document.createElement("p");
		p.style.whiteSpace = "pre-wrap";
		buf.forEach((ln, idx) => {
			if (idx) p.appendChild(document.createTextNode("\n"));
			inline(p, ln);
		});
		out.push(p);
	}
	return out;
}

// Replace target's children with rendered blocks. Used for incremental updates
// of a single item's body, never for the whole transcript.
export function renderMarkdown(target, text) {
	target.replaceChildren(...markdownNodes(text));
}
