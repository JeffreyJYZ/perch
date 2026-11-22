// The crust surface this app uses.
//
// crust exports TypeScript rather than a `dist/`, so a plain check type-checks crust's own sources
// too — and one of them trips the `Uint8Array` / `BodyInit` change in current DOM typings, which is
// theirs to fix, not ours. Mapping the module here keeps `bun check` about this repo's code; the
// real package still answers at runtime, and `crust doctor` and `crust build` prove the actual API
// rather than a declaration.

declare module "crust" {
	export interface WindowConfig {
		label: string;
		url?: string;
		width?: number;
		height?: number;
		minWidth?: number;
		minHeight?: number;
		title?: string;
		material?: string;
	}

	export interface CrustConfig {
		app: {
			id: string;
			name: string;
			version: string;
			icon?: string;
			activate?: "always" | "first" | "never";
		};
		windows: WindowConfig[];
		dev?: { url?: string; beforeDevCommand?: string };
		build?: { assets?: string; beforeBuildCommand?: string; urlScheme?: string };
		/** crust 0.2.9 surfaces this app declares; each registers only when its section exists. */
		pty?: { shell?: string };
		preview?: { width?: number; height?: number };
		browser?: { origins?: string[] };
		/** Probe-only: `"none"` launches without activating, and page testing needs no activation. */
		testing?: { activation?: "auto" | "none" | "on-demand" };
		security?: {
			capabilities?: { name: string; actions: string[] }[];
			grants?: Record<string, string[]>;
		};
	}

	export interface App {
		command(name: string, handler: (args: Record<string, unknown>) => unknown | Promise<unknown>): void;
		on(event: string, listener: (...args: unknown[]) => void): void;
		invoke(name: string, args?: Record<string, unknown>): Promise<unknown>;
		quit(): void;
		run(): Promise<void>;
	}

	export const app: App;

	/** The app-side structured logger: same file, level filter and redaction as crust's own lines. */
	export interface AppLogger {
		trace(message: string, fields?: Record<string, unknown>): void;
		debug(message: string, fields?: Record<string, unknown>): void;
		info(message: string, fields?: Record<string, unknown>): void;
		warn(message: string, fields?: Record<string, unknown>): void;
		error(message: string, fields?: Record<string, unknown>): void;
		tag(name: string): AppLogger;
	}
	export const log: AppLogger;
	export function createLog(tag?: string): AppLogger;
}

/** v0.2.13's documented bundle-safe entry. Declared here for the same reason as `crust` above. */
declare module "crust/native/darwin" {
	export function darwinDialogAdapter(): unknown;
	export function darwinKeychainAdapter(): unknown;
	export function darwinMenuAdapter(options?: { appName?: string }): unknown;
	export function darwinNotificationAdapter(): unknown;
}
