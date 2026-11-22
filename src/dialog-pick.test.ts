import { expect, test } from "bun:test";
import {
	NATIVE_LOADERS,
	native,
	nativeLoadNote,
	pickFolder,
	type NativeLoaders,
	type NativeNote,
	type PickAdapter,
	type PickNote,
} from "./dialog-pick.ts";

const FOLDER = "/Users/jyz/dev/worktrees/perch-alpha";

function capture(): { lines: string[]; fields: Record<string, unknown>[]; note: PickNote } {
	const lines: string[] = [];
	const fields: Record<string, unknown>[] = [];
	const note: PickNote = (message, extra) => {
		lines.push(message);
		fields.push(extra ?? {});
	};
	return { lines, fields, note };
}

test("a picked path returns it; the one log line names the status and never the path", async () => {
	const { lines, fields, note } = capture();
	const adapter: PickAdapter = async (options) => {
		expect(options).toEqual({ directory: true });
		return { paths: [FOLDER] };
	};
	const result = await pickFolder(adapter, note);
	expect(result).toEqual({ path: FOLDER });
	expect(lines).toEqual(["folder pick picked"]);
	expect(fields[0]?.status).toBe("picked");
	expect(JSON.stringify({ lines, fields })).not.toContain(FOLDER);
});

test("a cancel returns null with no reason and logs one cancelled line", async () => {
	const { lines, fields, note } = capture();
	const adapter: PickAdapter = async () => ({ paths: [] });
	const result = await pickFolder(adapter, note);
	expect(result.path).toBeNull();
	expect("reason" in result).toBe(false);
	expect(lines).toEqual(["folder pick cancelled"]);
	expect(fields[0]?.status).toBe("cancelled");
});

test("a typed refusal returns null plus its message, and that message reaches the log", async () => {
	const { lines, fields, note } = capture();
	const reason = "NSOpenPanel could not be shown";
	const adapter: PickAdapter = async () => ({ paths: [], message: reason });
	const result = await pickFolder(adapter, note);
	expect(result).toEqual({ path: null, reason });
	expect(lines).toEqual([`folder pick refused: ${reason}`]);
	expect(fields[0]?.status).toBe("refused");
});

test("a thrown error returns null plus its message and logs one error line", async () => {
	const { lines, fields, note } = capture();
	const reason = "crust: openPanel refused (busy); an NSOpenPanel sheet is already up";
	const adapter: PickAdapter = async () => {
		throw new Error(reason);
	};
	const result = await pickFolder(adapter, note);
	expect(result).toEqual({ path: null, reason });
	expect(lines).toEqual([`folder pick error: ${reason}`]);
	expect(fields[0]?.status).toBe("error");
});

test("an answer with no usable path is a cancel, not a failure", async () => {
	const { lines, note } = capture();
	const result = await pickFolder(async () => ({ paths: [42] }), note);
	expect(result).toEqual({ path: null });
	expect(lines).toEqual(["folder pick cancelled"]);
});

test("every native module has one bundled literal loader, asserted structurally", () => {
	expect(Object.keys(NATIVE_LOADERS).sort()).toEqual([
		"platform/darwin/dialog.ts",
		"platform/darwin/keychain.ts",
		"platform/darwin/menu-api.ts",
		"platform/darwin/notifications.ts",
	]);
	for (const load of Object.values(NATIVE_LOADERS)) expect(typeof load).toBe("function");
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
