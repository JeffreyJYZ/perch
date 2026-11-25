/**
 * The one production call site for the dev theme seam. Kept out of main.ts so the
 * bootstrap stays under the file cap; the decision itself lives in theme-seam.ts.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { setForcedAccent } from "./accent-effective.ts";
import { builtBundleMarker } from "./bundle.ts";
import { log } from "./log.ts";
import { setForcedTheme } from "./theme-effective.ts";
import { installThemeBoot } from "./theme-seam.ts";
import { read as readSettings } from "./store/settings.ts";

/** Called before `app.run()`, so the generated script exists when the window loads. */
export function installAppThemeBoot(): void {
	const path = join(process.cwd(), "public", "theme-boot.js");
	let original = "";
	try {
		original = readFileSync(path, "utf8");
	} catch {}
	const decision = installThemeBoot({
		env: process.env.PERCH_THEME,
		bundleMarker: builtBundleMarker(),
		stored: readSettings().theme,
		accentEnv: process.env.PERCH_ACCENT,
		storedAccent: readSettings().accent,
		frame: process.env.PERCH_BOOT_FRAME,
		path,
		write: (target, contents) => writeFileSync(target, contents),
		note: (level, line) => log[level](line),
	});
	// A dev run leaves no tracked-file edit behind: the stub returns on graceful exit.
	if (decision.applied && original) {
		const restore = () => {
			try {
				writeFileSync(path, original);
			} catch {}
		};
		process.once("beforeExit", restore);
		process.once("SIGTERM", restore);
		process.once("SIGINT", restore);
	}
	setForcedTheme(decision.theme);
	setForcedAccent(decision.accent);
}
