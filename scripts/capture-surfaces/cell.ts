import { connectTestApp } from "crust/test";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { withHold } from "./cell-hold.ts";
import { SURFACES } from "./surfaces.ts";
import { waitForSeamFrame } from "./cells-core.ts";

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

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
let code = 0;
const app = await connectTestApp();
try {
	const waited = await app.waitFor("#app", { timeoutMs: 10000 });
	if (!waited?.found) throw new Error(`waitFor #app failed (found=${waited?.found})`);

	if (process.env.PERCH_BROWSER_URL) {
		// Drive the dock's own pane to a URL the gateway refuses. No seam paints the error:
		// the pane reaches that state itself, and the declared selector gates the capture.
		const url = process.env.PERCH_BROWSER_URL;
		const budget = Number(process.env.PERCH_CAPTURE_READY_MS ?? 8000);
		await withHold(
			app,
			"main",
			async () => {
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
					await sleep(250);
				}
				if (!dockOk) throw new Error("dock never opened");
				const typed = await app.invoke("testing", "type", { selector: "#browser-url", text: url });
				if (typed?.ok !== true) throw new Error(`browser URL not typed ${JSON.stringify(typed)}`);
				const clicked = await app.invoke("testing", "click", { selector: ".browser-go" });
				if (clicked?.ok !== true) throw new Error(`browser Go not clicked ${JSON.stringify(clicked)}`);
				const bytes = await waitForSeamFrame(cachePath, app, surface.captureMs + budget + 15000);
				const error = await app.invoke("testing", "query", { selector: ".browser-error" });
				const retry = await app.invoke("testing", "query", { selector: ".browser-retry" });
				console.log(
					`cell: browser-error visible=${error?.visible} text=${JSON.stringify(error?.text)} retry visible=${retry?.visible}`,
				);
				console.log(`cell: seam ${cachePath} bytes=${bytes}`);
			},
			surface.captureMs + budget + 30000,
		);
	} else if (surface.name === "browser-dock") {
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
				await sleep(250);
			}
			if (!dockOk) throw new Error("dock never opened");
			await sleep(1500);
			const shot = await app.invoke("browser", "capture", { label: "perch-browser" });
			if (!shot?.png) throw new Error(`browser.capture failed ${JSON.stringify(shot)}`);
			if (!cachePath) throw new Error("PERCH_FRAME_CACHE is unset");
			mkdirSync(dirname(cachePath), { recursive: true });
			writeFileSync(cachePath, Buffer.from(shot.png, "base64"));
			console.log(`cell: cache ${cachePath} ${shot.width}x${shot.height}`);
		});
	} else {
		// The app's own probe seam arms at PERCH_CAPTURE_MS and calls window.capture with
		// ignoreOcclusion and prime, the proven path for a view WebKit stopped compositing.
		const bytes = await waitForSeamFrame(cachePath, app, surface.captureMs + 15000);
		console.log(`cell: seam ${cachePath} bytes=${bytes}`);
	}
} catch (err) {
	console.error(`cell: ${err instanceof Error ? err.message : String(err)}`);
	code = 1;
} finally {
	app.close();
}
process.exit(code);
