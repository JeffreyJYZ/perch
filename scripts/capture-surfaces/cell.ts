import { connectTestApp } from "crust/test";
import { writeFileSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { withHold } from "./cell-hold.ts";
import { SURFACES } from "./surfaces.ts";

const raw = process.env.PERCH_CELL ?? process.env.PERCH_CAPTURE ?? "";
const [surfaceName, theme] = raw.split(":");
if (!surfaceName || !theme) {
	console.error("cell: PERCH_CELL must be <surface>:<theme>");
	process.exit(1);
}

const surface = SURFACES.find((s) => s.name === surfaceName && s.theme === theme);
if (!surface) {
	console.error(`cell: unknown surface ${surfaceName}:${theme}`);
	process.exit(1);
}

const cachePath = process.env.PERCH_FRAME_CACHE ?? "";

// A native panel and a native preview have no webview frame; the row is declared, never faked.
if (surface.nativePanel || surface.nativeCapture === "preview") {
	console.log(
		`cell: native-panel ${surface.nativePanel ?? surface.noSeam ?? "native preview never paints offscreen"}`,
	);
	process.exit(0);
}

let code = 0;
const app = await connectTestApp();
try {
	const waited = await app.waitFor("#app", { timeoutMs: 10000 });
	if (!waited?.found) throw new Error(`waitFor #app failed (found=${waited?.found})`);

	let buf: Buffer;
	let dims = "";
	if (surface.name === "browser-dock") {
		await withHold(app, "main", async () => {
			const until = Date.now() + 15000;
			let dockOk = false;
			while (Date.now() < until) {
				try {
					const st = await app.invoke("browser", "state", { label: "perch-browser" });
					if (st?.ok === true) {
						dockOk = true;
						break;
					}
				} catch {}
				await new Promise((r) => setTimeout(r, 250));
			}
			if (!dockOk) throw new Error("dock never opened");
			await new Promise((r) => setTimeout(r, 1500));
			const shot = await app.invoke("browser", "capture", { label: "perch-browser" });
			if (!shot?.png) throw new Error(`browser.capture failed ${JSON.stringify(shot)}`);
			buf = Buffer.from(shot.png, "base64");
			dims = `${shot.width}x${shot.height}`;
		});
	} else {
		const result = await app.capture();
		if (!result?.ok || !result.png) throw new Error(`capture failed: ${JSON.stringify(result)}`);
		buf = Buffer.from(result.png, "base64");
		dims = `${result.width}x${result.height}`;
	}

	if (buf.length < 1024) throw new Error(`capture too small (${buf.length} bytes)`);
	if (!cachePath) throw new Error("PERCH_FRAME_CACHE is unset");
	mkdirSync(dirname(cachePath), { recursive: true });
	writeFileSync(cachePath, buf);
	console.log(`cell: cache ${cachePath} ${dims} bytes=${buf.length}`);
} catch (err) {
	console.error(`cell: ${err instanceof Error ? err.message : String(err)}`);
	code = 1;
} finally {
	app.close();
}
process.exit(code);
