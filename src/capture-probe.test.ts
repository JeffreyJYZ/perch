import { expect, test } from "bun:test";
import { BUNDLE_PATH } from "./bundle.ts";
import { captureProbe } from "./capture-probe.ts";

const DEV = "/Users/jyz/.bun/bin/bun";
const BUNDLED = `${BUNDLE_PATH}crust-app`;

test("a capture path in dev arms the probe flag", () => {
	expect(captureProbe("/tmp/shot.png", DEV)).toEqual({ path: "/tmp/shot.png", probe: true });
});

test("a ready selector rides on the dev probe flag", () => {
	expect(captureProbe("/tmp/shot.png", DEV, "#review-pane .rp-file")).toEqual({
		path: "/tmp/shot.png",
		probe: true,
		ready: "#review-pane .rp-file",
	});
});

test("a declared readiness budget rides on the dev probe flag", () => {
	expect(captureProbe("/tmp/shot.png", DEV, ".browser-error", 35000)).toEqual({
		path: "/tmp/shot.png",
		probe: true,
		ready: ".browser-error",
		readyBudgetMs: 35000,
	});
});

test("a missing or invalid budget leaves the page default in place", () => {
	expect(captureProbe("/tmp/shot.png", DEV, ".browser-error")).toEqual({
		path: "/tmp/shot.png",
		probe: true,
		ready: ".browser-error",
	});
	expect(captureProbe("/tmp/shot.png", DEV, ".browser-error", 0)).toEqual({
		path: "/tmp/shot.png",
		probe: true,
		ready: ".browser-error",
	});
	expect(captureProbe("/tmp/shot.png", DEV, ".browser-error", Number.NaN)).toEqual({
		path: "/tmp/shot.png",
		probe: true,
		ready: ".browser-error",
	});
});

test("no capture path arms nothing, even in dev", () => {
	expect(captureProbe(undefined, DEV)).toBeUndefined();
	expect(captureProbe("", DEV)).toBeUndefined();
});

test("a bundle marker refuses the flag even with a capture path", () => {
	expect(captureProbe("/tmp/shot.png", BUNDLED)).toBeUndefined();
	expect(captureProbe("/tmp/shot.png", `/work/dist/perch-crust.app/Contents/MacOS/crust-app`)).toBeUndefined();
});
