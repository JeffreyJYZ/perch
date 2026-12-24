/**
 * The surfaces this pass opens. Each is a real route into the preview page, not a second render:
 * the default rail, Files, the model picker, settings and the command palette. No surface needs a
 * live backend; the palette opens from its in-page chord, never an OS key.
 */
export type Surface = { name: string; root: string; ready: string; open?: string; walk?: string };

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
	{
		name: "settings",
		root: "#settings",
		ready: "#settings .settings-index-link",
		open: "document.querySelector('#settings-open')?.click()",
		walk: "(() => { for (const link of document.querySelectorAll('.settings-index-link')) link.click(); return true; })()",
	},
	{
		name: "palette",
		root: "#palette-host",
		ready: "#palette-host .pick-row",
		open: "document.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', code: 'KeyK', metaKey: true, bubbles: true }))",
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
			if (surface.walk) await cdp.eval(surface.walk);
			return true;
		}
		await Bun.sleep(100);
	}
	return false;
}
