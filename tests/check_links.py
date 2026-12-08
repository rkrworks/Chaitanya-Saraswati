import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def collect_html_files():
    files = [os.path.join(ROOT, "index.html"), os.path.join(ROOT, "404.html")]
    pages_dir = os.path.join(ROOT, "pages")
    for fn in sorted(os.listdir(pages_dir)):
        if fn.endswith(".html"):
            files.append(os.path.join(pages_dir, fn))
    return files


def main():
    errors = []
    attr_rx = re.compile(r'(?:href|src)=["\']([^"\']+)["\']')
    for html_path in collect_html_files():
        rel_html = os.path.relpath(html_path, ROOT)
        html_dir = os.path.dirname(html_path)
        content = open(html_path, encoding="utf-8").read()
        for raw_target in attr_rx.findall(content):
            if raw_target.startswith(("http://", "https://", "mailto:", "tel:", "javascript:", "data:", "#")):
                continue
            target_no_hash = raw_target.split("#")[0].split("?")[0]
            if not target_no_hash:
                continue
            resolved = os.path.normpath(os.path.join(html_dir, target_no_hash))
            if not os.path.exists(resolved):
                errors.append(f"{rel_html}: missing link/asset target '{raw_target}'")

    pyq_path = os.path.join(ROOT, "data", "pyq", "index.json")
    pyq = json.load(open(pyq_path, encoding="utf-8"))
    for p in pyq.get("officialPapers", []):
        pdf_path = os.path.normpath(os.path.join(ROOT, p["file"]))
        if not os.path.exists(pdf_path):
            errors.append(f"data/pyq/index.json: missing PDF '{p['file']}'")

    mat_path = os.path.join(ROOT, "data", "materials", "index.json")
    mat_dir = os.path.join(ROOT, "materials")
    has_materials_dir = os.path.isdir(mat_dir)
    mat_count = 0
    if os.path.exists(mat_path):
        mat = json.load(open(mat_path, encoding="utf-8"))
        for m in mat.get("materials", []):
            mat_count += 1
            if not has_materials_dir and m["file"].startswith("materials/"):
                continue
            f_path = os.path.normpath(os.path.join(ROOT, m["file"]))
            if not os.path.exists(f_path):
                errors.append(f"data/materials/index.json: missing file '{m['file']}'")
            if m.get("previewFile"):
                pv_path = os.path.normpath(os.path.join(ROOT, m["previewFile"]))
                if not os.path.exists(pv_path):
                    errors.append(f"data/materials/index.json: missing previewFile '{m['previewFile']}'")

    if errors:
        print("\n".join(errors), file=sys.stderr)
        sys.exit(1)
    mat_note = "" if has_materials_dir else " (materials/ omitted from workspace)"
    print(f"Link & asset integrity passed across {len(collect_html_files())} HTML files, {len(pyq.get('officialPapers', []))} PYQ PDFs, and {mat_count} study materials{mat_note}.")


if __name__ == "__main__":
    main()
