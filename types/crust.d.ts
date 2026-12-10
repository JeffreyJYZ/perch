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

/**
 * `crust/plugin` is a real entry the app mounts; without this declaration it resolves to
 * `src/plugins/index.ts`, whose own imports drag crust's whole implementation into the check. Only
 * the members this app uses are declared, which is the point: the typecheck stays about our code.
 */
declare module "crust/plugin" {
	/** Loosely typed on purpose: the app passes plans through, it never reads their fields. */
	export type MenuItemPlan = unknown;

	/** The native menu half, as the app implements it in tests and receives it from crust. */
	export interface MenuAdapter {
		setAppMenu(items: readonly MenuItemPlan[]): void;
		showContext(items: readonly MenuItemPlan[], at: { readonly x: number; readonly y: number }): void;
		reset(): void;
		read?(): readonly unknown[];
		isDefault?(): boolean;
		onSelect(handler: (id: string) => void): () => void;
	}

	export interface PluginDefinition<
		Commands = Record<string, (args?: unknown, ctx?: unknown) => unknown>,
	> {
		readonly name: string;
		readonly commands: Commands;
	}

	/** A platform keychain driver; never typed in full because the app treats it opaquely. */
	export interface KeychainAdapter {
		set(args: { service: string; account: string; secret: string }): unknown;
		get(args: { service: string; account: string }): unknown;
		delete(args: { service: string; account: string }): unknown;
		list?(args: { service?: string }): unknown;
	}

	export function createKeychainPlugin(
		adapter?: KeychainAdapter,
		platform?: string,
	): PluginDefinition<{
		set(args?: { service?: string; account?: string; secret?: string }): unknown;
		get(args?: { service?: string; account?: string }): unknown;
		delete(args?: { service?: string; account?: string }): unknown;
		list(args?: { service?: string }): unknown;
	}>;
	export const keychainPlugin: ReturnType<typeof createKeychainPlugin>;

	export function createMenuPlugin(
		adapter?: MenuAdapter,
	): PluginDefinition<{
		setAppMenu(args?: unknown, ctx?: unknown): Record<string, unknown>;
		showContext(args?: unknown, ctx?: unknown): Record<string, unknown>;
		reset(): Record<string, unknown>;
	}>;

	export function createNotificationPlugin(
		adapter?: unknown,
	): PluginDefinition<{
		requestPermission(): Promise<unknown>;
		notify(options: { title: string; body?: string }): Promise<unknown>;
	}>;

	/** The launch URL crust holds after `app.run()`; `null` when the OS delivered none. */
	export const deepLink: {
		url(): string | null;
	};
}

/**
 * The two logging tests reach crust's logger through the app's `@/*` alias, which at runtime maps
 * into crust's `src/logging`. Declaring it here keeps that resolution out of the typecheck, so the
 * tests still exercise the real module while the program only sees the four calls they make.
 */
declare module "@/logging" {
	export function configureLogger(options: {
		root?: string;
		level?: "trace" | "debug" | "info" | "warn" | "error";
		console?: boolean;
	}): void;
	export function flushLogger(): Promise<void>;
	export function loggerPaths(): { file: string };
	export function resetLogger(): void;
}
