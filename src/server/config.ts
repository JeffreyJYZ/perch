// The HTTP transport is off by default. `server: true` in settings.json turns it on at boot;
// PERCH_SERVER=1 is the no-file override. Nothing here starts a listener.

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { getDataDir } from "../store/paths.ts";

export function serverEnabled(): boolean {
	if (process.env.PERCH_SERVER === "1") return true;
	try {
		const raw: unknown = JSON.parse(readFileSync(join(getDataDir(), "settings.json"), "utf8"));
		if (raw !== null && typeof raw === "object") {
			return (raw as Record<string, unknown>).server === true;
		}
	} catch {
		// No settings file, or one that cannot be read: stay off.
	}
	return false;
}
