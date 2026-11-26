// The failure line must name the cause, not echo the joined evidence blob. The first fixture is a
// trimmed snippet from the matrix-v5 run where the whole blob used to appear after `FAIL`.
import { expect, test } from "bun:test";
import {
	classifyFailure,
	failureLine,
	failureReason,
	OFF_SPACE,
	offActiveSpace,
} from "./failure.ts";
import type { Row } from "./util.ts";

const EVIDENCE =
	"2026-11-25T06:10:51.491Z INFO app app.ready ready with 1 window | " +
	"2026-11-25T06:10:51.489Z INFO app app.log capture parked | " +
	"2026-11-25T06:10:54.897Z INFO plugin log.write capture-metrics scrollHeight=908 clientHeight=480 scrollTop=0";

const NO_PNG =
	"page error: 2026-11-25T06:10:33.333Z WARN plugin log.write capture failed: window.capture answered no png | " +
	EVIDENCE;

test("a no-png failure names the capture reason, not the seam evidence", () => {
	expect(failureReason(NO_PNG)).toBe("capture failed: window.capture answered no png");
	const line = failureLine("search-all dark", NO_PNG, 3, 46488);
	expect(
		line.startsWith(
			"FAIL search-all dark: capture failed: window.capture answered no png | evidence: ",
		),
	).toBe(true);
	expect(line).toContain("app.ready ready with 1 window");
	expect(line.endsWith("(3/3 attempts, 46488ms)")).toBe(true);
});

test("a row with a frame succeeds whatever its evidence says", () => {
	const row = {
		surface: "about",
		theme: "dark",
		accent: "green",
		path: "docs/design/preview/about-dark-real.png",
		bytes: "1234",
		dims: "1200x800",
		evidence: "pixel dark median 12 | capture failed: stale line",
	} satisfies Row;
	expect(classifyFailure("about dark", row, "capture failed: stale line", 1, 100)).toBe("");
});

test("other named causes win over the blob", () => {
	expect(failureReason("boot timeout: ui.state not dispatched within 8000ms | " + EVIDENCE)).toBe(
		"boot timeout: ui.state not dispatched within 8000ms",
	);
	expect(failureReason("theme-pixel dark about: measured luminance 90 | " + EVIDENCE)).toBe(
		"theme-pixel dark about: measured luminance 90",
	);
	expect(failureReason("needs-activation: capture would take focus | " + EVIDENCE)).toBe(
		"needs-activation: capture would take focus",
	);
});

test("a window off the active Space names that root cause first", () => {
	const real =
		"  window    main number 32281, visible 1, on active space 0, collection behavior 130, fullscreen false";
	expect(offActiveSpace(real)).toBe(true);
	expect(offActiveSpace(real.replace("space 0", "space 1"))).toBe(false);
	const evidence = `${OFF_SPACE} | capture failed: window.capture answered no png | ${EVIDENCE}`;
	expect(failureReason(evidence)).toBe("capture failed: window.capture answered no png");
	expect(failureReason(`${OFF_SPACE} | ${EVIDENCE}`)).toBe(OFF_SPACE);
	expect(failureLine("tabs dark", evidence, 3, 46479)).toContain(
		`FAIL tabs dark: capture failed: window.capture answered no png | evidence: ${OFF_SPACE}`,
	);
});

test("an unnamed no-frame ending still gets a short reason", () => {
	expect(failureReason("")).toBe("no frame");
	expect(failureReason(EVIDENCE)).toBe(
		"2026-11-25T06:10:51.491Z INFO app app.ready ready with 1 window",
	);
});
