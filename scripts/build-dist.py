import os
import re
import shutil
import subprocess

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DIST = os.path.join(ROOT, "dist")


def audit_css_vars(text):
    defined = set(re.findall(r"(--[a-z0-9-]+)\s*:", text))
    used = set(re.findall(r"var\(\s*(--[a-z0-9-]+)", text))
    missing = sorted(used - defined)
    if missing:
        raise RuntimeError(f"Undefined CSS custom properties: {missing}")
    return len(defined), len(used)


def minify_css(text):
    text = re.sub(r"/\*[\s\S]*?\*/", "", text)
    text = re.sub(r"\s+", " ", text)
    text = re.sub(r"\s*([{:;,>()+~])\s*", r"\1", text)
    text = text.replace(";}", "}")
    return text.strip()


def minify_js(src):
    out = []
    i = 0
    n = len(src)
    in_single = False
    in_double = False
    in_tmpl = False
    in_regex = False
    last_non_ws = ""
    pending_space = False

    while i < n:
        ch = src[i]
        if (in_single or in_double or in_tmpl or in_regex) and ch == "\\":
            out.append(src[i:i + 2])
            last_non_ws = src[i + 1] if i + 1 < n else ch
            i += 2
            continue
        elif not in_single and not in_double and not in_tmpl and not in_regex and ch == "'" and len(out) >= 2 and out[-1] == "+" and out[-2] == "'":
            out.pop()
            out.pop()
            pending_space = False
            in_single = True
            last_non_ws = ch
            i += 1
            continue
        elif not in_single and not in_double and not in_tmpl and not in_regex and ch == "'":
            pending_space = False
            in_single = True
            out.append(ch)
            last_non_ws = ch
            i += 1
            continue
        elif in_single and ch == "'":
            in_single = False
            out.append(ch)
            last_non_ws = ch
            i += 1
            continue
        elif not in_single and not in_double and not in_tmpl and not in_regex and ch == '"':
            pending_space = False
            in_double = True
            out.append(ch)
            last_non_ws = ch
            i += 1
            continue
        elif in_double and ch == '"':
            in_double = False
            out.append(ch)
            last_non_ws = ch
            i += 1
            continue
        if not in_single and not in_double and not in_regex and ch == "`":
            in_tmpl = not in_tmpl
            pending_space = False
            out.append(ch)
            last_non_ws = ch
            i += 1
            continue
        if not in_single and not in_double and not in_tmpl:
            if not in_regex and ch == "/" and i + 1 < n and src[i + 1] != "*":
                prev_tail = "".join(out[-12:]).strip()
                if not prev_tail or prev_tail[-1] in "(=,:;!&|?[{" or prev_tail.endswith("return"):
                    in_regex = True
                    pending_space = False
                    out.append(ch)
                    last_non_ws = ch
                    i += 1
                    continue
            elif in_regex and ch == "/":
                in_regex = False
                out.append(ch)
                last_non_ws = ch
                i += 1
                continue

        if in_single or in_double or in_tmpl or in_regex:
            out.append(ch)
            last_non_ws = ch
            i += 1
            continue

        if ch in " \t\r\n":
            pending_space = True
            i += 1
            continue

        if ch in "{}()[];,?:":
            if ch == "}" and out and out[-1] == ";":
                out.pop()
            pending_space = False
            out.append(ch)
            last_non_ws = ch
            i += 1
            continue

        if pending_space:
            if (last_non_ws.isalnum() or last_non_ws in "_$") and (ch.isalnum() or ch in "_$"):
                out.append(" ")
            elif (last_non_ws in "+-" and ch == last_non_ws):
                out.append(" ")
            elif last_non_ws in ")]\"'`" and (ch.isalnum() or ch in "_$"):
                out.append(" ")
            pending_space = False

        out.append(ch)
        last_non_ws = ch
        i += 1

    res = "".join(out)
    return res


def build():
    if os.path.exists(DIST):
        shutil.rmtree(DIST)
    os.makedirs(DIST, exist_ok=True)

    skip_dirs = {".git", ".github", "dist", "tests", "__pycache__", ".taste-skill", "docs"}
    for root, dirs, files in os.walk(ROOT):
        dirs[:] = [d for d in dirs if d not in skip_dirs]
        rel = os.path.relpath(root, ROOT)
        dest_dir = DIST if rel == "." else os.path.join(DIST, rel)
        os.makedirs(dest_dir, exist_ok=True)
        for fn in files:
            if fn in {"features-antigravity-prompt.md", "README.md", "CHANGELOG.md"}:
                continue
            src = os.path.join(root, fn)
            dst = os.path.join(dest_dir, fn)
            if fn.endswith(".css"):
                raw = open(src, encoding="utf-8").read()
                audit_css_vars(raw)
                with open(dst, "w", encoding="utf-8") as f:
                    f.write(minify_css(raw))
            elif fn.endswith(".js") and not fn.endswith("bundle.js"):
                raw = open(src, encoding="utf-8").read()
                minified = minify_js(raw)
                with open(dst, "w", encoding="utf-8") as f:
                    f.write(minified)
                chk = subprocess.run(["node", "--check", dst], capture_output=True, text=True)
                if chk.returncode != 0:
                    raise RuntimeError(f"Minified JS failed syntax check in {fn}: {chk.stderr}")
            elif fn.endswith(".html"):
                raw = open(src, encoding="utf-8").read()
                comp = re.sub(r">\s+<", "><", raw).strip()
                with open(dst, "w", encoding="utf-8") as f:
                    f.write(comp)
            elif fn.endswith(".json"):
                import json
                obj = json.load(open(src, encoding="utf-8"))
                with open(dst, "w", encoding="utf-8") as f:
                    json.dump(obj, f, ensure_ascii=False, separators=(",", ":"))
            else:
                shutil.copy2(src, dst)

    src_bytes = 0
    dst_bytes = 0
    for root, dirs, files in os.walk(DIST):
        rel = os.path.relpath(root, DIST)
        for fn in files:
            if fn.endswith((".css", ".js", ".html", ".json")) and fn not in {"bundle.js", "search-index.json"}:
                s_path = os.path.join(ROOT, fn) if rel == "." else os.path.join(ROOT, rel, fn)
                d_path = os.path.join(root, fn)
                src_bytes += os.path.getsize(s_path)
                dst_bytes += os.path.getsize(d_path)
    pct = round((1 - dst_bytes / src_bytes) * 100, 1) if src_bytes else 0
    print(f"Built dist/ — CSS custom properties audited; web assets reduced from {src_bytes} to {dst_bytes} bytes ({pct}% reduction).")


if __name__ == "__main__":
    build()
