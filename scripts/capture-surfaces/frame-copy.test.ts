/** A landing is only real when the destination is read back; v19 reported a file it never wrote. */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "bun:test";
import { auditLanded, digest, landFrame } from "./frame-copy.ts";

function scratch(): { dir: string; source: string; destination: string } {
	const dir = mkdtempSync(join(tmpdir(), "perch-land-"));
	const source = join(dir, "cache.png");
	const destination = join(dir, "docs.png");
	writeFileSync(destination, "");
	return { dir, source, destination };
}

test("a landing reports the destination bytes, not the source bytes", () => {
	const { dir, source, destination } = scratch();
	try {
		writeFileSync(source, "fresh-frame");
		writeFileSync(destination, "stale-frame-from-the-previous-run");
		const landed = landFrame(source, destination);
		expect(readFileSync(destination, "utf8")).toBe("fresh-frame");
		expect(landed.bytes).toBe(readFileSync(destination).length);
		expect(landed.hash).toBe(digest(readFileSync(destination)));
	} finally {
		rmSync(dir, { recursive: true, force: true });
	}
});

test("a landing onto a path that is not a file throws instead of reporting a frame", () => {
	const { dir, source, destination } = scratch();
	try {
		writeFileSync(source, "fresh-frame");
		// A directory where the frame belongs is what a wrong preview path looks like:
		// the write never reaches a file, so nothing may be reported as written.
		rmSync(destination, { force: true });
		mkdirSync(destination);
		expect(() => landFrame(source, destination)).toThrow();
	} finally {
		rmSync(dir, { recursive: true, force: true });
	}
});

test("a same-size overwrite by a later writer is caught by the post-run audit", () => {
	const { dir, source, destination } = scratch();
	try {
		writeFileSync(source, "frame-A");
		const landed = landFrame(source, destination);
		writeFileSync(destination, "frame-B");
		const failures = auditLanded([
			{ path: "docs/design/preview/home-dark-real.png", dest: destination, hash: landed.hash },
		]);
		expect(failures).toHaveLength(1);
		expect(failures[0]).toContain("home-dark-real.png changed after landing");
		expect(failures[0]).toContain(landed.hash);
	} finally {
		rmSync(dir, { recursive: true, force: true });
	}
});

test("an untouched landing passes the audit, including one whose bytes were never read", () => {
	const { dir, source, destination } = scratch();
	try {
		writeFileSync(source, "frame-A");
		const landed = landFrame(source, destination);
		const failures = auditLanded([
			{ path: "docs/design/preview/home-dark-real.png", dest: destination, hash: landed.hash },
			// A native panel and a no-seam row have no destination; they are not audited.
			{ path: "—" },
		]);
		expect(failures).toEqual([]);
	} finally {
		rmSync(dir, { recursive: true, force: true });
	}
});

test("a destination deleted after its copy is named, never silently skipped", () => {
	const { dir, source, destination } = scratch();
	try {
		writeFileSync(source, "frame-A");
		const landed = landFrame(source, destination);
		rmSync(destination);
		const failures = auditLanded([
			{ path: "docs/design/preview/tabs-dark-real.png", dest: destination, hash: landed.hash },
		]);
		expect(failures).toHaveLength(1);
		expect(failures[0]).toContain("tabs-dark-real.png missing after landing");
	} finally {
		rmSync(dir, { recursive: true, force: true });
	}
});
