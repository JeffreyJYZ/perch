/**
 * Live data check for the review frame. A picture cannot prove what `diff`
 * answered or how many file rows the pane drew, so this boots the same dev seam
 * with the review seed and prints both numbers. It writes no frame.
 */
import { connectTestApp } from "crust/test";

const ID = "20261214-120000-1";
const app = await connectTestApp();
let code = 0;
try {
	const first = await app.waitFor("#review-pane .rp-file", { timeoutMs: 12000 });
	if (!first?.found) throw new Error("review pane drew no file row");
	const row = await app.query("#review-pane .rp-file");
	const second = await app.query("#review-pane .rp-file:nth-child(2)");
	const answer = await app.invoke<{
		ok?: boolean;
		files?: Array<{ path: string; diff: string }>;
		reason?: string;
	}>("app", "invoke", { name: "diff", args: { id: ID } });
	const files = Array.isArray(answer?.files) ? answer.files : [];
	const patch = files.map((file) => file.diff).join("\n");
	const rows = 1 + (second?.exists === true ? 1 : 0);
	const lines = patch.split("\n");
	const add = lines.filter((line) => line.startsWith("+") && !line.startsWith("+++")).length;
	const del = lines.filter((line) => line.startsWith("-") && !line.startsWith("---")).length;
	// <details open> carries an empty `open` attribute; a collapsed row has none.
	const expanded = Object.hasOwn(row?.attributes ?? {}, "open");
	console.log(
		`review-verify diff ok=${answer?.ok === true} files=${files.length} ` +
			`path=${files[0]?.path ?? ""} chars=${patch.length} ` +
			`hasAdd=${patch.includes("+  return total + 2;")} ` +
			`hasDel=${patch.includes("-  return total + 1;")} reason=${answer?.reason ?? ""}`,
	);
	console.log(`review-verify rows=${rows} hunks=${add + del} add=${add} del=${del}`);
	console.log(`review-verify expanded=${expanded}`);
	if (answer?.ok !== true || files.length !== 1 || !patch.trim() || rows !== 1 || !expanded) code = 1;
} catch (error) {
	console.error(`review-verify: ${error instanceof Error ? error.message : String(error)}`);
	code = 1;
} finally {
	app.close();
}
process.exit(code);
