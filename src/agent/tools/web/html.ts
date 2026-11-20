/** Text extraction for fetch. Deterministic, no dependencies, no HTML parser to configure. */

const COMMENTS = /<!--[\s\S]*?-->/g;
const NON_TEXT = /<(script|style|noscript|svg|template|head)\b[^>]*>[\s\S]*?<\/\1\s*>/gi;
const DOCTYPE = /<!doctype[^>]*>/gi;
const TAGS = /<[^>]*>/g;
const ENTITY = /&(#x[0-9a-f]+|#[0-9]+|[a-z]+);/gi;

const NAMED: Record<string, string> = {
	amp: "&",
	lt: "<",
	gt: ">",
	quot: '"',
	apos: "'",
	nbsp: " ",
	mdash: "—",
	ndash: "–",
	hellip: "…",
};

function decode(name: string): string {
	const key = name.toLowerCase();
	if (key in NAMED) return NAMED[key] ?? name;
	if (key.startsWith("#x")) {
		const point = Number.parseInt(key.slice(2), 16);
		return Number.isFinite(point) ? String.fromCodePoint(point) : name;
	}
	if (key.startsWith("#")) {
		const point = Number.parseInt(key.slice(1), 10);
		return Number.isFinite(point) ? String.fromCodePoint(point) : name;
	}
	return name;
}

/** Strip markup and decode entities, leaving readable text with collapsed whitespace. */
export function extractText(html: string): string {
	return html
		.replace(COMMENTS, " ")
		.replace(NON_TEXT, " ")
		.replace(DOCTYPE, " ")
		.replace(TAGS, " ")
		.replace(ENTITY, (_whole, name: string) => decode(name))
		.replace(/[\t\r\f\v]+/g, " ")
		.replace(/[ ]{2,}/g, " ")
		.replace(/\n[ \t]*\n(?:[ \t]*\n)+/g, "\n\n")
		.trim();
}
