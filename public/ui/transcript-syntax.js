// Tiny syntax highlighter for transcript code and diff lines. Builds spans only —
// no innerHTML — so untrusted model text stays inert. The class names map 1:1 to
// the --p-syntax-* ramp in tokens.css; plain text inherits the punctuation colour.

// One alternation keeps token priority: comment, string, number, keyword,
// call, type. Group order below mirrors the CLASS ramp.
const TOKEN = /(\/\/[^\n]*|\/\*[\s\S]*?\*\/)|("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|`(?:[^`\\]|\\.)*`)|\b(\d+(?:\.\d+)?)\b|\b(export|import|from|function|const|let|var|return|if|else|for|while|await|async|new|class|interface|type|extends|implements|void|null|undefined|true|false|this)\b|(\b[A-Za-z_$][\w$]*(?=\s*\())|(\b[A-Z][\w$]*\b)/g;

const CLASS = [
	"trs-syn-comment",
	"trs-syn-string",
	"trs-syn-number",
	"trs-syn-keyword",
	"trs-syn-function",
	"trs-syn-type",
];

function span(doc, cls, text) {
	const node = doc.createElement("span");
	if (cls) node.className = cls;
	node.textContent = text;
	return node;
}

/** Plain runs are text nodes, not elements: no stray inline boxes in layout audits. */
function plain(doc, text) {
	return typeof doc.createTextNode === "function" ? doc.createTextNode(text) : span(doc, "", text);
}

/** Highlight one line. Returns DOM nodes; text between tokens is a plain span. */
export function highlightLine(line, doc = globalThis.document) {
	const out = [];
	const re = new RegExp(TOKEN.source, "g");
	let last = 0;
	let match;
	while ((match = re.exec(line))) {
		if (match.index > last) out.push(plain(doc, line.slice(last, match.index)));
		let cls = "";
		for (let i = 1; i < CLASS.length + 1; i++) {
			if (match[i]) {
				cls = CLASS[i - 1];
				break;
			}
		}
		out.push(span(doc, cls, match[0]));
		last = match.index + match[0].length;
	}
	if (last < line.length) out.push(plain(doc, line.slice(last)));
	return out;
}

/** Highlight a whole block, one .trs-code-line span per source line. */
export function highlightBlock(code, doc = globalThis.document) {
	const lines = String(code ?? "").split("\n");
	return lines.map((line, index) => {
		const row = span(doc, "trs-code-line");
		const parts = highlightLine(line, doc);
		if (index < lines.length - 1) parts.push(plain(doc, "\n"));
		row.replaceChildren(...parts);
		return row;
	});
}
