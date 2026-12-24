// Page half of the dev-only geometry seam. Every ending crosses the bridge through
// `logging.write`, the sink the host log records; a console echo alone is invisible.
import { collectGeometry } from "./geometry-dump.js";

export const DUMP_LINE = "geometry dump";

/**
 * Build the dispatch handler once per mount. `crust`, `logLine` and `warn` are
 * injected so the handler is testable without a window or a bridge.
 */
export function createGeometryAction({ crust, logLine, warn }) {
	return async function geometryAction() {
		if (typeof crust?.invoke !== "function") {
			warn("geometry dump failed: no crust bridge");
			return;
		}
		const rows = collectGeometry();
		for (const row of rows) await logLine("info", `geometry:element ${JSON.stringify(row)}`);
		await logLine("info", `${DUMP_LINE} ${rows.length} elements`);
		return rows.length;
	};
}
