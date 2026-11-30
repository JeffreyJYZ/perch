/**
 * The surfaces this pass opens. Each is a real route into the preview page, not a second render:
 * the default rail, the Files pane and the model picker. Settings and the palette stay out of this
 * pass; the report names them as a scope limit.
 */
export type Surface = { name: string; root: string; ready: string; open?: string };

export const SURFACES: Surface[] = [
	{ name: "default", root: "#app", ready: ".tr-item" },
	{
		name: "files",
		root: "#file-pane",
		ready: ".file-row",
		open: "document.querySelector('#rail-files')?.click()",
	},
	{
		name: "models",
		root: "#model-host",
		ready: ".pick-row",
		open: "document.querySelector('#composer-model')?.click()",
	},
];

type Evaluator = { eval: <T>(expression: string) => Promise<T> };

export async function openSurface(cdp: Evaluator, surface: Surface): Promise<boolean> {
	if (surface.open) await cdp.eval(surface.open);
	for (let attempt = 0; attempt < 50; attempt++) {
		if (await cdp.eval<boolean>(`!!document.querySelector(${JSON.stringify(surface.ready)})`)) {
			// The first row is not the whole list: the preview answers `file.list` and the app paints
			// directories before files. One settle keeps both themes measuring the same rows.
			await Bun.sleep(250);
			return true;
		}
		await Bun.sleep(100);
	}
	return false;
}
