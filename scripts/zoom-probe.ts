/**
 * Wave 111 — headless zoom layout probe. No desktop app, no bridge, no OS input:
 * serves public/ through the preview harness and measures the real DOM in Chrome
 * at 80% and 150% CSS zoom (the same property page-zoom.js writes).
 *
 *   bun scripts/zoom-probe.ts        # exit 0 clean, 1 on a layout violation
 */
import { resolve } from "node:path";

const REPO = resolve(import.meta.dir, "..");
const URL = "http://127.0.0.1:4317/";
const SESSION = "wave111-zoom-probe";

type Reply = { success: boolean; data?: { result?: unknown }; error?: unknown };

async function cli(args: string[], stdin?: string): Promise<Reply> {
	const proc = Bun.spawn(["agent-browser", ...args], {
		cwd: REPO,
		stdout: "pipe",
		stderr: "pipe",
		stdin: stdin === undefined ? "ignore" : "pipe",
	});
	if (stdin !== undefined) {
		proc.stdin.write(stdin);
		proc.stdin.end();
	}
	const [text, err, code] = await Promise.all([
		new Response(proc.stdout).text(),
		new Response(proc.stderr).text(),
		proc.exited,
	]);
	if (code !== 0) throw new Error(`agent-browser ${args.join(" ")}: ${err.trim() || text.trim()}`);
	return JSON.parse(text) as Reply;
}

const browser = (args: string[], stdin?: string) => cli(["--session", SESSION, "--json", ...args], stdin);
const ready = async (): Promise<boolean> => {
	try {
		return (await fetch(URL)).ok;
	} catch {
		return false;
	}
};

/** Intentional clamps are excluded: tool-output previews, sr-only text, ellipsis labels. */
const PROBE = `(() => {
  const root = document.documentElement;
  const label = (el) => el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') +
    (typeof el.className === 'string' && el.className ? '.' + el.className.trim().split(/\\s+/).slice(0, 2).join('.') : '');
  const intentional = (el) => el.closest('.sr-only, .visually-hidden') ||
    Boolean(el.style.maxHeight && /hidden|clip/.test(getComputedStyle(el).overflowY));
  const out = {};
  for (const z of ['80%', '150%']) {
    root.style.zoom = z;
    document.body.getBoundingClientRect();
    const clipped = [];
    for (const el of document.querySelectorAll('#app *')) {
      const cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden' || intentional(el)) continue;
      if (el.scrollWidth > el.clientWidth + 1 && /(hidden|clip)/.test(cs.overflowX) && cs.textOverflow !== 'ellipsis') {
        clipped.push({ kind: 'horizontal', el: label(el), scroll: el.scrollWidth, client: el.clientWidth });
      }
      if (el.scrollHeight > el.clientHeight + 1 && /(hidden|clip)/.test(cs.overflowY)) {
        clipped.push({ kind: 'fixed-height band', el: label(el), scroll: el.scrollHeight, client: el.clientHeight });
      }
    }
    const t = document.querySelector('#transcript');
    const app = document.querySelector('#app');
    out[z] = {
      clipped,
      transcript: { scrollHeight: t.scrollHeight, clientHeight: t.clientHeight, scrollWidth: t.scrollWidth, clientWidth: t.clientWidth },
      app: { scrollWidth: app.scrollWidth, clientWidth: app.clientWidth },
    };
  }
  root.style.zoom = '100%';
  return out;
})()`;

async function main(): Promise<number> {
	let server: ReturnType<typeof Bun.spawn> | undefined;
	if (!(await ready())) {
		server = Bun.spawn(["bun", "scripts/preview.ts"], { cwd: REPO, stdout: "ignore", stderr: "pipe" });
		for (let i = 0; i < 50 && !(await ready()); i++) await Bun.sleep(100);
		if (!(await ready())) throw new Error("preview server did not start");
	}
	try {
		await browser(["open", URL]);
		await browser(["wait", "--fn", "document.querySelectorAll('.session-row').length > 0"]);
		const reply = await browser(["--json", "eval", "--stdin"], PROBE);
		const result = (reply.data?.result ?? null) as Record<string, {
			clipped: Array<{ kind: string; el: string; scroll: number; client: number }>;
			transcript: Record<string, number>;
			app: Record<string, number>;
		}> | null;
		if (!result) throw new Error(`probe returned no result: ${JSON.stringify(reply.error)}`);
		let failed = 0;
		for (const [zoom, row] of Object.entries(result)) {
			const measures = row.transcript;
			const scrolls = measures.scrollHeight > measures.clientHeight;
			const fits = measures.scrollWidth <= measures.clientWidth + 1 && row.app.scrollWidth <= row.app.clientWidth + 1;
			if (!fits || !scrolls) failed += 1;
			console.log(`  ${zoom}  clipped ${row.clipped.length}  transcript ${measures.scrollHeight}/${measures.clientHeight}  fits ${fits}  measures ${scrolls}`);
			for (const item of row.clipped) console.log(`    ${item.kind}: ${item.el} ${item.scroll} > ${item.client}`);
		}
		return failed === 0 && Object.values(result).every((row) => row.clipped.length === 0) ? 0 : 1;
	} finally {
		await browser(["close"]).catch(() => undefined);
		server?.kill();
	}
}

try {
	process.exit(await main());
} catch (error) {
	console.error(String(error instanceof Error ? error.message : error));
	process.exit(2);
}
