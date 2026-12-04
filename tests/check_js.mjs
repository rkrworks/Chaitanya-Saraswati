import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const JS_DIR = path.join(ROOT, "js");
const API_DIR = path.join(ROOT, "api");
const BRIDGE_DIR = path.join(ROOT, "packages", "platform-bridge");
const CORE_JS_DIR = path.join(ROOT, "packages", "web-core", "js");

function collectJsFiles(dir) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...collectJsFiles(full));
    else if (entry.name.endsWith(".js")) out.push(full);
  }
  return out;
}

function hasLineCommentOutsideStrings(src) {
  let inSingle = false;
  let inDouble = false;
  let inTmpl = false;
  let inRegex = false;
  for (let i = 0; i < src.length - 1; i++) {
    const ch = src[i];
    const next = src[i + 1];
    if (ch === "\\" && (inSingle || inDouble || inTmpl || inRegex)) {
      i++;
      continue;
    }
    if (!inDouble && !inTmpl && !inRegex && ch === "'") inSingle = !inSingle;
    else if (!inSingle && !inTmpl && !inRegex && ch === '"') inDouble = !inDouble;
    else if (!inSingle && !inDouble && !inRegex && ch === "`") inTmpl = !inTmpl;
    else if (!inSingle && !inDouble && !inTmpl) {
      if (ch === "/" && next === "/") {
        if (inRegex) continue;
        return true;
      }
      if (ch === "/" && next !== "*") {
        const prev = src.slice(Math.max(0, i - 16), i).trimEnd();
        const prevChar = prev.slice(-1);
        if ("(=,:;!&|?[{".includes(prevChar) || prev.endsWith("return")) {
          inRegex = !inRegex;
        }
      } else if (inRegex && ch === "/") {
        inRegex = false;
      }
    }
  }
  return false;
}

const files = [
  ...collectJsFiles(JS_DIR),
  ...collectJsFiles(API_DIR),
  ...collectJsFiles(BRIDGE_DIR),
  ...collectJsFiles(CORE_JS_DIR)
].sort();
const errors = [];

for (const full of files) {
  const fn = path.relative(ROOT, full);
  try {
    execFileSync(process.execPath, ["--check", full], { stdio: "pipe" });
  } catch (err) {
    errors.push(`${fn}: syntax error: ${err.stderr?.toString() || err.message}`);
  }
  const src = fs.readFileSync(full, "utf8");
  if (/\bconsole\.log\s*\(/.test(src)) {
    errors.push(`${fn}: contains console.log leftover`);
  }
  if (hasLineCommentOutsideStrings(src)) {
    errors.push(`${fn}: contains // comment`);
  }
  if (/\bcatch\s*(\([^)]*\))?\s*\{\s*\}/.test(src)) {
    errors.push(`${fn}: contains empty catch block`);
  }
  if (/\.catch\s*\(\s*(function\s*\([^)]*\)|(\([^)]*\)|[a-zA-Z_$][\w$]*)\s*=>)\s*\{\s*\}\s*\)/.test(src)) {
    errors.push(`${fn}: contains empty .catch() handler`);
  }
}

if (errors.length) {
  console.error(errors.join("\n"));
  process.exit(1);
}
console.log(`JS syntax & clean-code linter passed across ${files.length} files (${files.map((f) => path.relative(ROOT, f)).join(", ")}).`);
