import { expect, test } from "bun:test";
import {
	NATIVE_LOADERS,
	PICK_ENV,
	dirExists,
	native,
	nativeLoadNote,
	pickFolder,
	resolvePick,
	type NativeLoaders,
	type NativeNote,
	type PickAdapter,
	type PickAnswer,
	type PickNote,
} from "./dialog-pick.ts";

const FOLDER = "/Users/jyz/dev/worktrees/perch-alpha";
const NATIVE = "/native/picked-by-the-panel";
const MARKER = ".app/Contents/MacOS/";

function countingAdapter(answer: PickAnswer = { paths: [NATIVE] }) {
	let count = 0;
	return {
		adapter: async () => {
			count += 1;
			return answer;
		},
		count: () => count,
	};
}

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

test("PERCH_PICK_DIR returns an absolute directory with one validation line and no adapter call", async () => {
	const lines: string[] = [];
	const { adapter, count } = countingAdapter();
	const result = await resolvePick(adapter, {
		value: FOLDER,
		checkDir: () => true,
		logLine: (line) => lines.push(line),
	});
	expect(result).toEqual({ path: FOLDER });
	expect(count()).toBe(0);
	expect(lines).toEqual([`folder pick validation: ${FOLDER}`]);
});

test("with no env the real adapter path is unchanged", async () => {
	const { lines, note } = capture();
	const { adapter, count } = countingAdapter();
	const result = await resolvePick(adapter, {}, note);
	expect(result).toEqual({ path: NATIVE });
	expect(count()).toBe(1);
	expect(lines).toEqual(["folder pick picked"]);
});

test("a relative env path is refused with a reason and never reaches the adapter", async () => {
	const lines: string[] = [];
	const { adapter, count } = countingAdapter();
	const result = await resolvePick(adapter, {
		value: "relative/dir",
		checkDir: () => true,
		logLine: (line) => lines.push(line),
	});
	expect(result).toEqual({
		path: null,
		reason: `${PICK_ENV} must be an absolute existing directory: relative/dir`,
	});
	expect(count()).toBe(0);
	expect(lines).toHaveLength(1);
	expect(lines[0]).toContain("folder pick validation refused");
});

test("an absolute but missing directory is refused with no adapter call", async () => {
	const { adapter, count } = countingAdapter();
	const result = await resolvePick(adapter, {
		value: "/definitely/not/a/real/dir",
		checkDir: () => false,
		logLine: () => {},
	});
	expect(result.path).toBeNull();
	expect(typeof result.reason).toBe("string");
	expect(count()).toBe(0);
});

test("a built-bundle marker ignores the env and uses the adapter", async () => {
	const lines: string[] = [];
	const { lines: notes, note } = capture();
	const { adapter, count } = countingAdapter();
	const result = await resolvePick(
		adapter,
		{ value: FOLDER, bundleMarker: MARKER, logLine: (line) => lines.push(line) },
		note,
	);
	expect(result).toEqual({ path: NATIVE });
	expect(count()).toBe(1);
	expect(lines).toEqual([]);
	expect(notes).toEqual(["folder pick picked"]);
});

test("dirExists accepts a directory and refuses a file or a missing path", () => {
	expect(dirExists("/tmp")).toBe(true);
	expect(dirExists("/etc/hosts")).toBe(false);
	expect(dirExists("/definitely/not/a/real/dir")).toBe(false);
});
