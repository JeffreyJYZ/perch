/** Static server for wave122-harness.html: real public/ sheets and modules, fixture bridge.
 *   bun scripts/wave122-serve.ts  →  http://127.0.0.1:4318/
 */
import { resolve, sep } from "node:path";

const ROOT = resolve(import.meta.dir, "..");
const PUBLIC = resolve(ROOT, "public");
const DESIGN = resolve(ROOT, "docs", "design");
const STUB_PARTS = [
	"preview-stub-data.js",
	"preview-stub-fixtures.js",
	"preview-stub-handlers.js",
	"preview-stub.js",
].map((name) => resolve(ROOT, "scripts", name));
const HARNESS = resolve(DESIGN, "wave122-harness.html");
const MODULE = resolve(DESIGN, "wave122-harness.js");
const HOST = "127.0.0.1";
const PORT = 4318;

const TYPES: Record<string, string> = {
	".html": "text/html; charset=utf-8",
	".js": "text/javascript; charset=utf-8",
	".css": "text/css; charset=utf-8",
	".json": "application/json; charset=utf-8",
	".svg": "image/svg+xml",
	".png": "image/png",
};

function contentType(path: string): string {
	const dot = path.lastIndexOf(".");
	return TYPES[dot < 0 ? "" : path.slice(dot).toLowerCase()] ?? "application/octet-stream";
}

function resolvePublic(pathname: string): string | undefined {
	let decoded: string;
	try { decoded = decodeURIComponent(pathname); } catch { return undefined; }
	const clean = decoded.replace(/^\/+/, "").replace(/\/+$/, "");
	if (!clean || clean.split("/").includes("..")) return undefined;
	const full = resolve(PUBLIC, ...clean.split("/"));
	if (full !== PUBLIC && !full.startsWith(PUBLIC + sep)) return undefined;
	return full;
}

function respond(file: string): Response {
	return new Response(Bun.file(file), {
		headers: { "Content-Type": contentType(file), "Cache-Control": "no-store" },
	});
}

/** The four stub parts joined into one classic script, matching preview.ts. */
async function stub(): Promise<Response> {
	const pieces = await Promise.all(STUB_PARTS.map((part) => Bun.file(part).text()));
	const body = `(() => {\n"use strict";\n${pieces.join("\n")}\n})();\n`;
	return new Response(body, { headers: { "Content-Type": TYPES[".js"]!, "Cache-Control": "no-store" } });
}

const server = Bun.serve({
	hostname: HOST,
	port: PORT,
	fetch(request) {
		const url = new URL(request.url);
		if (request.method !== "GET" && request.method !== "HEAD") {
			return new Response("method not allowed", { status: 405, headers: { Allow: "GET, HEAD" } });
		}
		if (url.pathname === "/") return respond(HARNESS);
		if (url.pathname === "/wave122.js") return respond(MODULE);
		if (url.pathname === "/preview-stub.js") return stub();
		const path = resolvePublic(url.pathname);
		return path ? respond(path) : new Response("not found", { status: 404 });
	},
});

console.log(`  wave122 harness  http://${HOST}:${PORT}/  (public/ sheets + modules, fixture stub)`);
const stop = (): void => { server.stop(true); process.exit(0); };
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
