/** CLI flags for the geometry audit. `cac` supplies --help and typed options. */
import { cac } from "cac";
import { SURFACES, type Surface } from "../capture-surfaces/surfaces.ts";

export const VALID_SURFACES = [...new Set(SURFACES.map((surface) => surface.name))];
export type ThemeChoice = "dark" | "light" | "both";

export type Options = {
	surfaces: Surface[];
	reportPath: string;
	flags: string;
};

/** Repeatable and comma-separated `--only`, validated before any boot starts. */
export function parseOptions(argv: string[], baselinePath: string, cwd: string): Options {
	const cli = cac("geometry-audit");
	cli.option("--only <surface>", `surface name, repeatable or comma-separated [${VALID_SURFACES.join(", ")}]`);
	cli.option("--themes <theme>", "dark | light | both (default: both)");
	cli.option("--report <path>", "scratch report path (default: committed baseline)");
	cli.help();
	const parsed = cli.parse(argv, { run: false }) as { options: Record<string, unknown> };

	const raw = parsed.options.only;
	const listed = (Array.isArray(raw) ? raw : raw === undefined ? [] : [raw])
		.flatMap((value) => String(value).split(","))
		.map((value) => value.trim())
		.filter(Boolean);
	const names = [...new Set(listed)];
	const unknown = names.filter((name) => !VALID_SURFACES.includes(name));
	if (unknown.length)
		throw new Error(
			`unknown surface ${unknown.join(", ")}; valid surfaces: ${VALID_SURFACES.join(", ")}`,
		);

	const themes = String(parsed.options.themes ?? "both");
	if (!["dark", "light", "both"].includes(themes))
		throw new Error(`invalid --themes ${themes}; valid themes: dark, light, both`);

	const surfaces = SURFACES.filter(
		(surface) =>
			(names.length === 0 || names.includes(surface.name)) &&
			(themes === "both" || surface.theme === themes),
	);
	const reportPath = String(parsed.options.report ?? baselinePath);
	const parts: string[] = [];
	if (names.length) parts.push(`--only ${names.join(",")}`);
	if (themes !== "both") parts.push(`--themes ${themes}`);
	if (reportPath !== baselinePath) parts.push(`--report ${reportPath}`);
	return {
		surfaces,
		reportPath,
		flags: parts.length ? parts.join(" ") : "none (full baseline)",
	};
}
