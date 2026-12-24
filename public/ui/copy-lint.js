// Copy lint for mounted page strings. Pure source scan: no DOM, no bridge, no network.
// Each rule is deliberately narrow so a pass means these five defects are absent.

const QUOTED = /(["'`])((?:\\.|(?!\1)[^\\]){2,})\1/g;
const VERB = /^(choose|open|copy|send|stop|save|close|add|create|retry|remove|reveal|hide|press|paste|check|filter|run|download|insert|switch|toggle|new|start|go|move|next|previous|restore|fold|show|clear|delete|select|confirm|use|browse|pick|attach|draft|enable|disable|apply|reload|undo|compact|fork|review|reference|search|help|settings|model|terminal)\b/i;
const ACTION_CONTEXT = /(button|action|menu|chip|tab)/i;
const EMPTY_CONTEXT = /(empty|EMPTY_|NO_|ZERO_)/;
const PROPER = /\b(Git|JSON|MCP|API|URL|IDs|PNG|JPEG|GIF|WebP|Enter|Shift|Tab|Esc)\b/;
const INSTRUCTION = /\b(choose|open|add|try|press|send|start|run|paste|enter|pick|check|switch|select|create|browse|reveal|save|search|type|set|use|review|read|look)\b/i;

/** The name a literal is bound to just before it: an object key (`hint:`), an
 *  assignment target (`EMPTY_HINT =`), or `hint` for the second positional
 *  argument of `emptyState(doc, copy, hint)`. Null when nothing names it. */
function literalField(prefix) {
	const keyed = /(?:^|[,{]\s*)([A-Za-z_$][\w$]*)\s*:\s*$/.exec(prefix);
	if (keyed) return keyed[1];
	if (/emptyState\([\s\S]*,\s*"[^"]*",\s*$/.test(prefix)) return "hint";
	const assigned = /([A-Za-z_$][\w$]*)\s*=\s*$/.exec(prefix);
	return assigned ? assigned[1] : null;
}

function literals(source) {
	const out = [];
	const lines = source.split("\n");
	for (let i = 0; i < lines.length; i++) {
		const line = lines[i];
		if (line.trim().startsWith("//")) continue;
		for (const match of line.matchAll(QUOTED)) {
			const text = match[2].replace(/\\n/g, " ").replace(/\\"/g, '"').replace(/\$\{[^}]*\}/g, "…");
			if (!/[A-Za-z]/.test(text) || text.length > 120) continue;
			if (!/\s/.test(text) && !ACTION_CONTEXT.test(line) && !/(?:label|figure|title|head|value)\(/i.test(line))
			continue;
			if (/[{}<>;=+?/]/.test(text)) continue;
			if (/^[a-z0-9][a-z0-9-]*(?:\s+[a-z0-9][a-z0-9-]*)+$/.test(text) && /-/.test(text)) continue;
			if (/^[a-z][A-Za-z]*\.[a-zA-Z.]+$/.test(text)) continue;
			const prefix = line.slice(0, match.index);
			out.push({ text, line: i + 1, lineText: line, at: match.index, prefix, field: literalField(prefix) });
		}
	}
	return out;
}

function isAction(entry) {
	return ACTION_CONTEXT.test(entry.lineText) && VERB.test(entry.text) && entry.text.length < 45;
}

function isEmpty(entry) {
	return EMPTY_CONTEXT.test(entry.lineText) && /^(no|nothing|empty)\b/i.test(entry.text) && /\.$/.test(entry.text);
}

const allCaps = (text) => /[A-Za-z]/.test(text) && text === text.toUpperCase();
const labelShape = (entry) =>
	entry.prefix
		.replace(/^\s*(?:const|let|var)\s+[A-Za-z_$][\w$]*\s*=\s*/, "")
		.replace(/^\s*[A-Za-z_$][\w$]*\.(?:append|appendChild)\(/, "")
		.trim();
const LABEL_SHAPE = /(label|figure|title|head|value)\(/i;
const isLabel = (text) => text.length <= 40 && !/[.!?…]/.test(text) && /^[\w\s·/+-]+$/.test(text);

/** Sibling labels drawn in one row must share a case: `Used / Limit / COST` fails. */
function mixedLabelCase(entries, report) {
	const seen = new Set();
	for (let a = 0; a < entries.length; a++) {
		for (let b = a + 1; b < entries.length; b++) {
			const one = entries[a];
			const two = entries[b];
			if (two.line - one.line > 2) break;
			const shape = labelShape(one);
			if (shape !== labelShape(two) || !LABEL_SHAPE.test(shape)) continue;
			if (!isLabel(one.text) || !isLabel(two.text)) continue;
			if (allCaps(one.text) === allCaps(two.text)) continue;
			const key = `${one.line}-${two.line}`;
			if (seen.has(key)) continue;
			seen.add(key);
			report("label-case-mismatch", two, `sibling labels disagree: "${one.text}" / "${two.text}"`);
		}
	}
}

/** A heading and the instruction beside it must not start with the same verb. */
function repeatedLeadingVerb(entries, report) {
	const STEP_ROW = /\[\s*["']\d{1,2}["']\s*,/;
	for (let i = 0; i + 1 < entries.length; i += 1) {
		const heading = entries[i];
		const instruction = entries[i + 1];
		if (heading.line !== instruction.line || !STEP_ROW.test(heading.lineText)) continue;
		const verb = (text) => /^([A-Za-z]+)\b/.exec(text)?.[1]?.toLowerCase() ?? "";
		const one = verb(heading.text);
		const two = verb(instruction.text);
		if (one && one === two && VERB.test(one))
			report("leading-verb-repeat", instruction, `"${one}" starts both lines`);
	}
}

/** Return every copy defect in one source file. Rule names are stable test surface. */
export function findCopyIssues(source, surface = "unknown") {
	const entries = literals(source);
	const issues = [];
	const report = (rule, entry, detail) => issues.push({ rule, surface, line: entry.line, text: entry.text, detail });
	for (const entry of entries) {
		if (entry.text.includes("..." )) report("dot-ellipsis", entry, "use the ellipsis character");
		if (isAction(entry) && /\.$/.test(entry.text)) report("action-period", entry, "action label has a trailing period");
		if (isAction(entry) && /(?:^|\s)[A-Z][a-z]+\s+[A-Z][a-z]+/.test(entry.text.replace(PROPER, "")))
			report("action-title-case", entry, "action label is not sentence case");
		if (isEmpty(entry) && !INSTRUCTION.test(entry.text)) {
			// The sibling exemption is structural: only a literal bound as a hint
			// (`hint:` key, hint assignment, emptyState's hint argument) counts.
			// A title or any other field on the same line does not.
			const hinted = entries.some(
				(other) => other !== entry && other.line === entry.line && /hint/i.test(other.field ?? ""),
			);
			if (!hinted) report("weak-empty", entry, "negating line needs an instruction");
		}
	}
	const all = entries.map((entry) => entry.text.toLowerCase()).join(" ");
	const doubleName = (a, b) => a.test(all) && b.test(all);
	if (doubleName(/\bfolders?\b/, /\bprojects?\b/)) report("concept-double-name", { line: 0, text: "folder/project" }, "one name per concept");
	if (doubleName(/\bchats?\b/, /\bsessions?\b/)) report("concept-double-name", { line: 0, text: "chat/session" }, "one name per concept");
	const keyNames = all.replace(/\bapi keys?\b/g, "");
	if (/\bapi keys?\b/.test(all) && /\bkeys?\b/.test(keyNames))
		report("concept-double-name", { line: 0, text: "key/API key" }, "one name per concept");
	mixedLabelCase(entries, report);
	repeatedLeadingVerb(entries, report);
	return issues;
}

export const COPY_RULES = [
	"action-period",
	"action-title-case",
	"dot-ellipsis",
	"concept-double-name",
	"weak-empty",
	"label-case-mismatch",
	"leading-verb-repeat",
];
