import json
import os
import re
import sys
import xml.etree.ElementTree as ET
import jsonschema

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, "data")


def token_set(s):
    return {w for w in re.sub(r"[^a-z0-9\s]", " ", s.lower()).split() if len(w) > 2}


def main():
    errors = []

    courses_schema = json.load(open(os.path.join(DATA, "schemas", "courses.schema.json"), encoding="utf-8"))
    pyq_schema = json.load(open(os.path.join(DATA, "schemas", "pyq.schema.json"), encoding="utf-8"))
    units_schema = json.load(open(os.path.join(DATA, "schemas", "units.schema.json"), encoding="utf-8"))
    mcq_schema = json.load(open(os.path.join(DATA, "schemas", "mcq.schema.json"), encoding="utf-8"))
    rev_schema = json.load(open(os.path.join(DATA, "schemas", "revision.schema.json"), encoding="utf-8"))

    courses_data = json.load(open(os.path.join(DATA, "courses.json"), encoding="utf-8"))
    pyq_data = json.load(open(os.path.join(DATA, "pyq", "index.json"), encoding="utf-8"))
    jsonschema.validate(courses_data, courses_schema)
    jsonschema.validate(pyq_data, pyq_schema)

    mat_index = os.path.join(DATA, "materials", "index.json")
    if os.path.exists(mat_index):
        mat_schema = json.load(open(os.path.join(DATA, "schemas", "materials.schema.json"), encoding="utf-8"))
        mat_data = json.load(open(mat_index, encoding="utf-8"))
        jsonschema.validate(mat_data, mat_schema)

    all_mcqs = []
    for c in courses_data["courses"]:
        code = c["code"]
        u = json.load(open(os.path.join(DATA, "units", f"{code}.json"), encoding="utf-8"))
        m = json.load(open(os.path.join(DATA, "mcq", f"{code}.json"), encoding="utf-8"))
        r = json.load(open(os.path.join(DATA, "revision", f"{code}.json"), encoding="utf-8"))
        jsonschema.validate(u, units_schema)
        jsonschema.validate(m, mcq_schema)
        jsonschema.validate(r, rev_schema)
        all_mcqs.extend(m["questions"])

    tok_cache = [(q["id"], token_set(q["question"])) for q in all_mcqs]
    for i in range(len(tok_cache)):
        id_a, ta = tok_cache[i]
        if not ta:
            continue
        for j in range(i + 1, len(tok_cache)):
            id_b, tb = tok_cache[j]
            if not tb:
                continue
            ov = len(ta & tb) / len(ta | tb)
            if ov > 0.85:
                errors.append(f"Near-duplicate MCQ (>85% overlap): {id_a} vs {id_b} ({ov:.2%})")

    html_files = [os.path.join(ROOT, "index.html"), os.path.join(ROOT, "404.html")]
    pages_dir = os.path.join(ROOT, "pages")
    for fn in sorted(os.listdir(pages_dir)):
        if fn.endswith(".html"):
            html_files.append(os.path.join(pages_dir, fn))

    titles = {}
    descs = {}
    for hp in html_files:
        rel = os.path.relpath(hp, ROOT)
        txt = open(hp, encoding="utf-8").read()

        if re.search(r'<script[^>]+src=["\']https?://', txt, re.I):
            errors.append(f"{rel}: external http(s) script tag found")
        if re.search(r'<link[^>]+rel=["\']stylesheet["\'][^>]+href=["\']https?://', txt, re.I):
            errors.append(f"{rel}: external http(s) stylesheet link found")
        if re.search(r'<img[^>]+src=["\']https?://', txt, re.I):
            errors.append(f"{rel}: external http(s) img tag found")

        tm = re.search(r"<title>([^<]+)</title>", txt)
        dm = re.search(r'<meta\s+name=["\']description["\']\s+content=["\']([^"\']+)["\']', txt)
        if not tm or not dm:
            errors.append(f"{rel}: missing <title> or <meta description>")
        else:
            t, d = tm.group(1), dm.group(1)
            if t in titles:
                errors.append(f"{rel}: duplicate <title> with {titles[t]}")
            titles[t] = rel
            if d in descs:
                errors.append(f"{rel}: duplicate <meta description> with {descs[d]}")
            descs[d] = rel

        for req_meta in ['rel="canonical"', 'property="og:title"', 'property="og:description"', 'property="og:type"', 'name="twitter:card"']:
            if req_meta not in txt:
                errors.append(f"{rel}: missing {req_meta}")

        for jm in re.finditer(r'<script type="application/ld\+json">([\s\S]*?)</script>', txt):
            json.loads(jm.group(1))

    ET.parse(os.path.join(ROOT, "sitemap.xml"))

    approved_rasters = {"icon-192.png", "icon-512.png", "icon-maskable-512.png", "apple-touch-icon.png"}
    assets_dir = os.path.join(ROOT, "assets")
    for fn in os.listdir(assets_dir):
        full = os.path.join(assets_dir, fn)
        if fn.endswith(".svg"):
            sz = os.path.getsize(full)
            if sz >= 4096:
                errors.append(f"assets/{fn}: SVG size {sz} >= 4096 bytes")
        elif fn.lower().endswith((".png", ".jpg", ".jpeg", ".bmp", ".webp")) and fn not in approved_rasters:
            errors.append(f"assets/{fn}: unapproved raster asset found")

    if errors:
        print("\n".join(errors), file=sys.stderr)
        sys.exit(1)
    print(f"Schemas, duplicate MCQ scan ({len(all_mcqs)} Qs), zero-CDN, SEO meta ({len(html_files)} pages), sitemap, and SVG size gate passed.")


if __name__ == "__main__":
    main()
