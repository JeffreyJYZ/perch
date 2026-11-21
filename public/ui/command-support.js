// Helpers the command router shares with the Help-menu actions. Kept out of commands.js so that
// file stays under the 200-line cap; no DOM or bridge state lives here.

export const SLASH = ["compact", "undo", "diff", "rename", "delete", "import", "ask"];
export const unknown = (name) => `no command named "${name}"; try compact, undo, diff, rename or delete`;

/** Draw a command answer as a structured note in the transcript. */
export function answer(ctx, item) {
	const items = ctx.state?.get("items") ?? [];
	ctx.state?.set("items", [...items, { kind: "command", ...item }]);
}

export function textOf(value) {
	return typeof value === "string" ? value : "";
}

/** Parent directory of a log path: openPath wants the folder holding app.jsonl, not the file. */
export function parentDir(path) {
	const cut = Math.max(path.lastIndexOf("/"), path.lastIndexOf("\\"));
	return cut > 0 ? path.slice(0, cut) : path;
}

const DOCS_URL = "https://crust.jyz.land";

/** Help rows open something outside the page through crust's opener plugin. A refusal is one
 *  console line, never a transcript note — the same quiet rule the Window bar uses. */
export function createHelpActions({ invoke, crust, warn = (line) => console.warn(line) }) {
	const opener = async (cmd, args, label) => {
		try {
			await crust?.invoke("opener", cmd, args);
		} catch (error) {
			warn(`${label} refused: ${String(error?.message ?? error)}`);
		}
	};
	return {
		"help.docs": () => opener("openUrl", { url: DOCS_URL }, "help.docs"),
		"help.logs": async () => {
			// quiet keeps a refused about.get off the transcript; its callback draws the one line.
			const info = await invoke("about.get", {}, { quiet: true, onFailure: (line) => warn(line) });
			const logPath = typeof info?.logPath === "string" ? info.logPath : "";
			if (!logPath) return; // a refused about.get already drew its one line
			await opener("openPath", { path: parentDir(logPath) }, "help.logs");
		},
	};
}
