/** A landing is only real when the destination is read back; v19 reported a file it never wrote. */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "bun:test";
import { auditLanded, digest, landFrame, distinctColorCount, contentFailure, CONTENT_MIN_DISTINCT } from "./frame-copy.ts";
import { deflateSync } from "node:zlib";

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

test("a same-size overwrite by a later writer is caught by the post-run audit", async () => {
	const { dir, source, destination } = scratch();
	try {
		writeFileSync(source, "frame-A");
		const landed = landFrame(source, destination);
		writeFileSync(destination, "frame-B");
		const failures = await auditLanded([
			{ path: "docs/design/preview/home-dark-real.png", dest: destination, hash: landed.hash },
		]);
		expect(failures).toHaveLength(1);
		expect(failures[0]).toContain("home-dark-real.png changed after landing");
		expect(failures[0]).toContain(landed.hash);
	} finally {
		rmSync(dir, { recursive: true, force: true });
	}
});

test("an untouched landing passes the audit, including one whose bytes were never read", async () => {
	const { dir, source, destination } = scratch();
	try {
		writeFileSync(source, "frame-A");
		const landed = landFrame(source, destination);
		const failures = await auditLanded([
			{ path: "docs/design/preview/home-dark-real.png", dest: destination, hash: landed.hash },
			// A native panel and a no-seam row have no destination; they are not audited.
			{ path: "—" },
		]);
		expect(failures).toEqual([]);
	} finally {
		rmSync(dir, { recursive: true, force: true });
	}
});

function crc32(buf: Buffer): number {
	let c = 0xffffffff;
	for (const b of buf) { c ^= b; for (let k = 0; k < 8; k += 1) c = (c >>> 1) ^ (0xedb88320 & -(c & 1)); }
	return (c ^ 0xffffffff) >>> 0;
}
function pngChunk(type: string, data: Buffer): Buffer {
	const len = Buffer.alloc(4); len.writeUInt32BE(data.length, 0);
	const t = Buffer.from(type, "ascii");
	const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(Buffer.concat([t, data])), 0);
	return Buffer.concat([len, t, data, crc]);
}
function pngBuffer(width: number, height: number, pixel: (x: number, y: number) => [number, number, number]): Buffer {
	const raw = Buffer.alloc(height * (1 + width * 3));
	for (let y = 0; y < height; y += 1) {
		raw[y * (1 + width * 3)] = 0;
		for (let x = 0; x < width; x += 1) {
			const [r, g, b] = pixel(x, y);
			const o = y * (1 + width * 3) + 1 + x * 3;
			raw[o] = r; raw[o + 1] = g; raw[o + 2] = b;
		}
	}
	const idat = deflateSync(raw);
	const ihdr = Buffer.alloc(13);
	ihdr.writeUInt32BE(width, 0); ihdr.writeUInt32BE(height, 4);
	ihdr[8] = 8; ihdr[9] = 2;
	return Buffer.concat([
		Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
		pngChunk("IHDR", ihdr),
		pngChunk("IDAT", idat),
		pngChunk("IEND", Buffer.alloc(0)),
	]);
}

test("a real committed frame passes the content check", async () => {
	const { mkdtempSync, writeFileSync, rmSync } = await import("node:fs");
	const { join } = await import("node:path");
	const { tmpdir } = await import("node:os");
	const dir = mkdtempSync(join(tmpdir(), "perch-content-"));
	try {
		const { materialize, tempDir, cleanDir } = await import("./committed-frames.ts");
		const frames = (await import("./committed-frames.ts")).committedRealFrames();
		const target = frames.find((f) => f.includes("about-dark-real.png"))!;
		const { default: fs } = await import("node:fs");
		const buf = fs.readFileSync(join("/Users/jyz/dev/apps/perch-crust", target));
		const p = join(dir, "real.png");
		writeFileSync(p, buf);
		const distinct = await distinctColorCount(p);
		expect(distinct).toBeGreaterThanOrEqual(CONTENT_MIN_DISTINCT);
		expect(await contentFailure(p)).toBeUndefined();
	} finally {
		rmSync(dir, { recursive: true, force: true });
	}
});

test("a solid-colour frame fails the content check naming its measured value", async () => {
	const { mkdtempSync, writeFileSync, rmSync } = await import("node:fs");
	const { join } = await import("node:path");
	const { tmpdir } = await import("node:os");
	const dir = mkdtempSync(join(tmpdir(), "perch-content-"));
	try {
		const p = join(dir, "solid.png");
		writeFileSync(p, pngBuffer(64, 64, () => [40, 40, 40]));
		const distinct = await distinctColorCount(p);
		expect(distinct).toBe(1);
		const failure = await contentFailure(p);
		expect(failure).toContain("blank frame");
		expect(failure).toContain("1 distinct");
	} finally {
		rmSync(dir, { recursive: true, force: true });
	}
});

test("a near-uniform frame with one small glyph fails, since a glyph adds too few colours", async () => {
	const { mkdtempSync, writeFileSync, rmSync } = await import("node:fs");
	const { join } = await import("node:path");
	const { tmpdir } = await import("node:os");
	const dir = mkdtempSync(join(tmpdir(), "perch-content-"));
	try {
		const p = join(dir, "glyph.png");
		writeFileSync(p, pngBuffer(64, 64, (x, y) => (x < 8 && y < 8 ? [0, 0, 0] : [240, 240, 240])));
		const distinct = await distinctColorCount(p);
		expect(distinct).toBe(2);
		const failure = await contentFailure(p);
		expect(failure).toContain("blank frame");
	} finally {
		rmSync(dir, { recursive: true, force: true });
	}
});

test("a destination deleted after its copy is named, never silently skipped", async () => {
	const { dir, source, destination } = scratch();
	try {
		writeFileSync(source, "frame-A");
		const landed = landFrame(source, destination);
		rmSync(destination);
		const failures = await auditLanded([
			{ path: "docs/design/preview/tabs-dark-real.png", dest: destination, hash: landed.hash },
		]);
		expect(failures).toHaveLength(1);
		expect(failures[0]).toContain("tabs-dark-real.png missing after landing");
	} finally {
		rmSync(dir, { recursive: true, force: true });
	}
});
