import { expect, test } from "bun:test";
import {
	NATIVE_LOADERS,
	native,
	nativeLoadNote,
	type NativeLoaders,
	type NativeNote,
} from "./dialog-pick.ts";

/** The four documented `crust/native/darwin` exports this app mounts, by module key. */
const DARWIN_ADAPTERS: Record<string, string> = {
	"platform/darwin/dialog.ts": "darwinDialogAdapter",
	"platform/darwin/keychain.ts": "darwinKeychainAdapter",
	"platform/darwin/menu-api.ts": "darwinMenuAdapter",
	"platform/darwin/notifications.ts": "darwinNotificationAdapter",
};

test("every native module loads its documented darwin adapter, asserted structurally", () => {
	expect(Object.keys(NATIVE_LOADERS).sort()).toEqual(Object.keys(DARWIN_ADAPTERS).sort());
	for (const [file, adapter] of Object.entries(DARWIN_ADAPTERS)) {
		const load = NATIVE_LOADERS[file];
		expect(typeof load).toBe("function");
		const source = load?.() as Record<string, unknown>;
		expect(typeof source[adapter]).toBe("function");
	}
});

test("one startup note per native load: loaded, or failed with the reason", async () => {
	const lines: string[] = [];
	const note: NativeNote = (level, message) => lines.push(`${level} ${message}`);
	const loaders: NativeLoaders = {
		"ok.ts": () => ({ darwinKeychainAdapter: () => "fake" }),
		"bad.ts": () => {
			throw new Error("module missing from bundle");
		},
	};
	expect(await native("ok.ts", loaders, note)).toEqual({
		darwinKeychainAdapter: expect.any(Function),
	});
	expect(await native("bad.ts", loaders, note)).toBeUndefined();
	expect(await native("absent.ts", loaders, note)).toBeUndefined();
	expect(lines).toEqual([
		"info native ok.ts loaded",
		"warn native bad.ts failed: module missing from bundle",
		"warn native absent.ts failed: no bundled loader",
	]);
	expect(nativeLoadNote("platform/darwin/keychain.ts")).toBe(
		"native platform/darwin/keychain.ts loaded",
	);
});
