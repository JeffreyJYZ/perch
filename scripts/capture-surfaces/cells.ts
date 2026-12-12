import { SURFACES } from "./surfaces.ts";
import { spawn } from "node:child_process";

const filter = process.argv.slice(2);
const targets = filter.length
	? SURFACES.filter((s) => filter.includes(s.name))
	: SURFACES;

const results: { id: string; code: number }[] = [];
for (const s of targets) {
	const env = {
		...process.env,
		PERCH_CAPTURE: `${s.name}:${s.theme}`,
		PERCH_SCREEN: s.screen ?? (s.name.startsWith("browser-dock") ? "browser" : ""),
		PERCH_THEME: s.theme,
		PERCH_ACCENT: s.accent ?? "green",
	};
	const args = [
		"test",
		"scripts/capture-surfaces/cell.ts",
		"--seconds",
		"60",
		"--config",
		"crust.probe.config.ts",
	];
	const code = await new Promise<number>((resolve) => {
		const p = spawn("crust", args, { env, stdio: "inherit" });
		p.on("exit", (c) => resolve(c ?? 1));
		p.on("error", () => resolve(1));
	});
	results.push({ id: `${s.name}:${s.theme}`, code });
	console.log(`cell ${s.name}:${s.theme} exit=${code}`);
}

const failed = results.filter((r) => r.code !== 0);
console.log(`summary: ${results.length - failed.length}/${results.length} ok`);
if (failed.length) {
	console.log("failures:");
	for (const f of failed) console.log(`  ${f.id} exit=${f.code}`);
	process.exit(1);
}