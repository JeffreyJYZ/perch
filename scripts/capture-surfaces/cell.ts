import { connectTestApp } from "crust/test";
import { writeFileSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { SURFACES } from "./surfaces.ts";

const raw = process.env.PERCH_CAPTURE ?? "";
const [surfaceName, theme] = raw.split(":");
if (!surfaceName || !theme) {
	console.error("cell: PERCH_CAPTURE must be <surface>:<theme>");
	process.exit(1);
}

const surface = SURFACES.find((s) => s.name === surfaceName && s.theme === theme);
if (!surface) {
	console.error(`cell: unknown surface ${surfaceName}:${theme}`);
	process.exit(1);
}

const selector = "#app";
const outPath = `docs/design/preview/${surface.out}`;

const app = await connectTestApp();
try {
	const waited = await app.waitFor(selector, { timeoutMs: 10000 });
	if (!waited?.found) {
		console.error(`cell: waitFor ${selector} failed (found=${waited?.found})`);
		process.exit(1);
	}

	let buf: Buffer;
	let dims = "";
	if (surface.name === "browser-dock") {
		const held = await app.invoke("testing", "hold", { label: "main", ttlMs: 60000 });
		if (!held?.ok) {
			console.error(`cell: hold failed ${JSON.stringify(held)}`);
			process.exit(1);
		}
		const until0 = Date.now() + 15000;
		while (Date.now() < until0) {
			try {
				const st = await app.invoke("browser", "state", { label: "perch-browser" });
				if (st?.ok === true) break;
			} catch {}
			await new Promise((r) => setTimeout(r, 250));
		}
		if (!held?.ok) {
			console.error(`cell: hold failed ${JSON.stringify(held)}`);
			process.exit(1);
		}
		// wait for dock
		const until = Date.now() + 10000;
		let dockOk = false;
		while (Date.now() < until) {
			const st = await app.invoke("browser", "state", { label: "perch-browser" });
			if (st?.ok === true) { dockOk = true; break; }
			await new Promise((r) => setTimeout(r, 250));
		}
		if (!dockOk) {
			console.error("cell: dock never opened");
			process.exit(1);
		}
		await new Promise((r) => setTimeout(r, 1500));
		const shot = await app.invoke("browser", "capture", { label: "perch-browser" });
		if (!shot?.png) {
			console.error(`cell: browser.capture failed ${JSON.stringify(shot)}`);
			process.exit(1);
		}
		await app.invoke("testing", "release", { label: "main" });
		buf = Buffer.from(shot.png, "base64");
		dims = `${shot.width}x${shot.height}`;
	} else {
		// browser-dock-chrome or normal: open dock first if chrome variant
		if (surface.name === "browser-dock-chrome") {
			await app.invoke("browser", "toggle", { label: "main" }).catch(() => {});
			await new Promise((r) => setTimeout(r, 1500));
		}
		const result = await app.capture();
		if (!result?.ok || !result.png) {
			console.error(`cell: capture failed: ${JSON.stringify(result)}`);
			process.exit(1);
		}
		buf = Buffer.from(result.png, "base64");
		dims = `${result.width}x${result.height}`;
	}

	if (buf.length < 1024) {
		console.error(`cell: capture too small (${buf.length} bytes)`);
		process.exit(1);
	}
	mkdirSync(dirname(outPath), { recursive: true });
	writeFileSync(outPath, buf);
	console.log(`cell: wrote ${outPath} ${dims} bytes=${buf.length}`);
} catch (err) {
	console.error(`cell: ${err instanceof Error ? err.message : String(err)}`);
	process.exit(1);
} finally {
	app.close();
}
process.exit(0);