import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const JS_DIR = path.join(ROOT, "js");
const OUT_DIR = path.join(ROOT, "build", "js");

const ENTRYPOINTS = [
  "platform-bridge.js",
  "feature-registry.js",
  "common.js",
  "cloud-sync.js",
  "mobile-reader.js",
  "auth.js",
  "home.js",
  "subject.js",
  "study-tools.js",
  "simulators.js",
  "egc-flashcards.js",
  "cram.js",
  "downloads.js",
  "pages.js"
];

fs.mkdirSync(OUT_DIR, { recursive: true });

await build({
  entryPoints: ENTRYPOINTS.map((name) => path.join(JS_DIR, name)),
  outdir: OUT_DIR,
  bundle: true,
  format: "iife",
  platform: "browser",
  target: ["es2020"],
  minify: false,
  sourcemap: false,
  logLevel: "silent"
});

console.log(`Built ${ENTRYPOINTS.length} browser bundles into build/js/ for HTTP & file:// compatibility.`);
