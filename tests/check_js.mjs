import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const JS_DIR = path.join(ROOT, "js");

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

const files = fs.readdirSync(JS_DIR).filter((f) => f.endsWith(".js")).sort();
const errors = [];

for (const fn of files) {
  const full = path.join(JS_DIR, fn);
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
}

if (errors.length) {
  console.error(errors.join("\n"));
  process.exit(1);
}
console.log(`JS syntax & clean-code linter passed across ${files.length} files (${files.join(", ")}).`);
