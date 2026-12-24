/**
 * Visual preview harness. Serves the real `public/` tree over loopback with a small warp in front
 * of the document: a classic script installs `window.crust` before the app's module scripts run.
 * No desktop app, no bridge, no network beyond this machine.
 *
 *   bun scripts/preview.ts   →   http://127.0.0.1:4317/
 */

import { resolve, sep } from "node:path";

const ROOT = resolve(import.meta.dir, "..");
const PUBLIC = resolve(ROOT, "public");
// The stub is four source parts concatenated into one classic script, in this order, so the single
// <script> tag and its synchronous install stay exactly as they were.
const STUB_PARTS = [
	"preview-stub-data.js",
	"preview-stub-fixtures.js",
	"preview-stub-handlers.js",
	"preview-stub.js",
].map((name) => resolve(ROOT, "scripts", name));
const HOST = "127.0.0.1";
const PORT = 4317;

const TYPES: Record<string, string> = {
	".html": "text/html; charset=utf-8",
	".js": "text/javascript; charset=utf-8",
	".mjs": "text/javascript; charset=utf-8",
	".css": "text/css; charset=utf-8",
	".json": "application/json; charset=utf-8",
	".map": "application/json; charset=utf-8",
	".svg": "image/svg+xml",
	".png": "image/png",
	".jpg": "image/jpeg",
	".jpeg": "image/jpeg",
	".gif": "image/gif",
	".webp": "image/webp",
	".ico": "image/x-icon",
	".woff": "font/woff",
	".woff2": "font/woff2",
	".ttf": "font/ttf",
	".txt": "text/plain; charset=utf-8",
};

function contentType(path: string): string {
	const dot = path.lastIndexOf(".");
	const ext = dot < 0 ? "" : path.slice(dot).toLowerCase();
	return TYPES[ext] ?? "application/octet-stream";
}

/** Static files come only from public/; a path that escapes it is refused. */
function resolvePublic(pathname: string): string | undefined {
	let decoded: string;
	try {
		decoded = decodeURIComponent(pathname);
	} catch {
		return undefined;
	}
	const clean = decoded.replace(/^\/+/, "").replace(/\/+$/, "");
	if (!clean || clean.split("/").includes("..")) return undefined;
	const full = resolve(PUBLIC, ...clean.split("/"));
	if (full !== PUBLIC && !full.startsWith(PUBLIC + sep)) return undefined;
	return full;
}

/**
 * The wrapper is the shipped index.html with one classic script tag inserted before any module.
 * Classic scripts execute during parsing; module scripts are deferred. That ordering is the whole
 * harness: theme.js and app.js see a populated window.crust on their first line.
 */
async function wrapper(): Promise<Response> {
	const file = Bun.file(resolve(PUBLIC, "index.html"));
	if (!(await file.exists())) {
		return new Response("public/index.html is missing", { status: 404, headers: TYPES[".txt"]! });
	}
	const tag = '\t<script src="/preview-stub.js"></script>';
	const html = (await file.text()).replace(/(<body\b[^>]*>)/i, `$1\n${tag}`);
	return new Response(html, {
		status: 200,
		headers: { "Content-Type": TYPES[".html"]!, "Cache-Control": "no-store" },
	});
}

/** One classic script: the four parts joined and wrapped, so the page still sees one tag. */
async function stub(): Promise<Response> {
	for (const part of STUB_PARTS) {
		if (!(await Bun.file(part).exists())) {
			return new Response(`${part.split("/").pop()} is missing`, { status: 404 });
		}
	}
	const pieces = await Promise.all(STUB_PARTS.map((part) => Bun.file(part).text()));
	const body = `(() => {\n"use strict";\n${pieces.join("\n")}\n})();\n`;
	return new Response(body, { headers: { "Content-Type": TYPES[".js"]!, "Cache-Control": "no-store" } });
}

const server = Bun.serve({
	hostname: HOST,
	port: PORT,
	async fetch(request) {
		const url = new URL(request.url);
		if (request.method !== "GET" && request.method !== "HEAD") {
			return new Response("method not allowed", { status: 405, headers: { Allow: "GET, HEAD" } });
		}
		if (url.pathname === "/") return await wrapper();
		if (url.pathname === "/preview-stub.js") return await stub();
		const path = resolvePublic(url.pathname);
		if (!path) return new Response("not found", { status: 404 });
		const file = Bun.file(path);
		if (!(await file.exists())) return new Response("not found", { status: 404 });
		return new Response(file, {
			headers: { "Content-Type": contentType(path), "Cache-Control": "no-store" },
		});
	},
});

console.log(`  preview   http://${HOST}:${PORT}/  (public/ + preview stub)`);

const stop = (): void => {
	server.stop(true);
	process.exit(0);
};
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
