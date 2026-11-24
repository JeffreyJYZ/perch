/** The built-bundle marker, shared by every dev-only seam. Dev's bun path carries no marker. */

/** A built crust bundle's executable sits under `<App>.app/Contents/MacOS/`; dev's bun path does not. */
export const BUNDLE_PATH = ".app/Contents/MacOS/";

/**
 * Return the marker when this process is a built bundle, `undefined` in dev.
 * Injectable so the guard is testable without launching anything.
 */
export function builtBundleMarker(execPath: string = process.execPath): string | undefined {
	return execPath.includes(BUNDLE_PATH) ? BUNDLE_PATH : undefined;
}
