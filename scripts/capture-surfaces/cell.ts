import { connectTestApp } from "crust/test";
import { writeFileSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";

const raw = process.env.PERCH_CAPTURE ?? "";
const [surface, theme] = raw.split(":");
if (!surface || !theme) {
	console.error("cell: PERCH_CAPTURE must be <surface>:<theme>");
	process.exit(1);
}

const selector = surface === "settings" ? "#settings" : "#app";

const outPath = `docs/design/preview/${surface}-${theme}-real.png`;

const app = await connectTestApp();
try {
	const waited = await app.waitFor(selector, { timeoutMs: 10000 });
	if (!waited?.found) {
		console.error(`cell: waitFor ${selector} failed (found=${waited?.found})`);
		process.exit(1);
	}
	const result = await app.capture();
	if (!result?.ok || !result.png) {
		console.error(`cell: capture failed: ${JSON.stringify(result)}`);
		process.exit(1);
	}
	const buf = Buffer.from(result.png, "base64");
	if (buf.length < 1024) {
		console.error(`cell: capture too small (${buf.length} bytes)`);
		process.exit(1);
	}
	mkdirSync(dirname(outPath), { recursive: true });
	writeFileSync(outPath, buf);
	console.log(`cell: wrote ${outPath} ${result.width}x${result.height} scale=${result.scale} bytes=${buf.length}`);
} catch (err) {
	console.error(`cell: ${err instanceof Error ? err.message : String(err)}`);
	process.exit(1);
} finally {
	app.close();
}
process.exit(0);