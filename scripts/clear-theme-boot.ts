/**
 * Restore the inert boot stub before a build. `crust dev` overwrites the tracked
 * stub with the effective theme, so an unattended build must never embed that
 * dev choice. Runs as `build.beforeBuildCommand`, before assets are collected.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const STUB = join(import.meta.dir, "..", "public", "theme-boot.js");
const SOURCE = join(import.meta.dir, "theme-boot.stub.js");

writeFileSync(STUB, readFileSync(SOURCE));
console.log("theme boot restored to the inert stub");
