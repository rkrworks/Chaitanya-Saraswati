import argparse
import json
import os
import shutil
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, "data")
SHARED_DATA = os.path.join(ROOT, "packages", "shared-data")


def sync_shared_to_data(check_only=False):
    if not os.path.isdir(SHARED_DATA):
        return []
    out_of_sync = []
    for root_dir, _, files in os.walk(SHARED_DATA):
        for fn in sorted(files):
            if not fn.endswith(".json"):
                continue
            src = os.path.join(root_dir, fn)
            rel = os.path.relpath(src, SHARED_DATA)
            dst = os.path.join(DATA, rel)
            src_txt = open(src, encoding="utf-8").read()
            dst_txt = open(dst, encoding="utf-8").read() if os.path.exists(dst) else ""
            if src_txt != dst_txt:
                if check_only:
                    out_of_sync.append("data/" + rel)
                else:
                    os.makedirs(os.path.dirname(dst), exist_ok=True)
                    shutil.copy2(src, dst)
    return out_of_sync


def load_json(path):
    with open(path, encoding="utf-8") as f:
        return json.load(f)


def build_bundle():
    mat_path = os.path.join(DATA, "materials", "index.json")
    bundle = {
        "courses": load_json(os.path.join(DATA, "courses.json")),
        "pyq": load_json(os.path.join(DATA, "pyq", "index.json")),
        "materials": load_json(mat_path) if os.path.exists(mat_path) else {"totalFiles": 0, "materials": []},
        "units": {},
        "mcq": {},
        "revision": {},
    }
    for c in bundle["courses"]["courses"]:
        code = c["code"]
        bundle["units"][code] = load_json(os.path.join(DATA, "units", f"{code}.json"))
        bundle["mcq"][code] = load_json(os.path.join(DATA, "mcq", f"{code}.json"))
        bundle["revision"][code] = load_json(os.path.join(DATA, "revision", f"{code}.json"))
    return bundle


def build_search_index(bundle):
    items = []
    for c in bundle["courses"]["courses"]:
        code = c["code"]
        items.append({
            "k": "Course",
            "c": code,
            "t": f"{code} — {c['title']}",
            "x": f"{code} {c['title']} {' '.join(c.get('objectives', []))}".lower(),
            "h": f"pages/{code}.html",
        })
        u_data = bundle["units"].get(code, {})
        for u in u_data.get("units", []):
            items.append({
                "k": "Unit",
                "c": code,
                "t": f"{code} · {u['title']}",
                "x": f"{code} {u['title']} {u.get('syllabusTopics', '')} {u.get('summary', '')}".lower(),
                "h": f"pages/{code}.html#unit-{u['unit']}",
            })
            for q in u.get("questionBank", []):
                items.append({
                    "k": "Question",
                    "c": code,
                    "t": q["question"],
                    "x": f"{code} {q['id']} {q['question']} {q.get('hint', '')}".lower(),
                    "h": f"pages/{code}.html#qb-{q['id']}",
                })
        for ex in u_data.get("experiments", []):
            items.append({
                "k": "Lab",
                "c": code,
                "t": f"{code} Exp {ex['no']}: {ex['title']}",
                "x": f"{code} exp {ex['no']} {ex['title']} {ex.get('procedure', '')}".lower(),
                "h": f"pages/{code}.html#exp-{ex['no']}",
            })
        m_data = bundle["mcq"].get(code, {})
        for q in m_data.get("questions", []):
            items.append({
                "k": "MCQ",
                "c": code,
                "t": q["question"],
                "x": f"{code} {q.get('topic', '')} {q['question']} {q.get('explanation', '')}".lower(),
                "h": f"pages/{code}.html#mcq-{q['id']}",
            })

    pyq = bundle["pyq"]
    for p in pyq.get("officialPapers", []):
        items.append({
            "k": "PYQ",
            "c": p["course"],
            "t": f"{p['title']} ({p['regulation']} · {p['session']})",
            "x": f"{p['course']} {p['legacyCode']} {p['title']} {p['regulation']} {p['session']} {p['mappedUnits']}".lower(),
            "h": f"pages/pyq.html?paper={p['id']}",
        })
    for s in pyq.get("samplePapers", []):
        all_qs = " ".join(s.get("partA", []) + s.get("partB", []))
        items.append({
            "k": "Sample Paper",
            "c": s["course"],
            "t": s["title"],
            "x": f"{s['course']} {s['title']} {all_qs}".lower(),
            "h": f"pages/pyq.html#{s['id']}",
        })
    for m in bundle.get("materials", {}).get("materials", []):
        items.append({
            "k": m.get("category", "Material"),
            "c": m["course"],
            "t": f"{m['title']} ({m['format']})",
            "x": f"{m['course']} {m['unit']} {m['topic']} {m['title']} {m['fileName']}".lower(),
            "h": f"pages/materials.html?id={m['id']}",
        })
    return items


def serialize_outputs(bundle, search_index, minify=True):
    sep = (",", ":") if minify else (", ", ": ")
    indent = None if minify else 2
    bundle_js = "window.CS_DATA=" + json.dumps(bundle, ensure_ascii=False, separators=sep, indent=indent) + ";\n"
    search_json = json.dumps(search_index, ensure_ascii=False, separators=sep, indent=indent) + "\n"
    return bundle_js, search_json


def main():
    parser = argparse.ArgumentParser(description="Sync data/bundle.js and data/search-index.json from /data/*.json")
    parser.add_argument("--check", action="store_true", help="Exit non-zero if bundle.js or search-index.json is out of sync")
    parser.add_argument("--minify", action="store_true", help="Minify generated outputs (default compact JSON)")
    args = parser.parse_args()

    bundle = build_bundle()
    search_index = build_search_index(bundle)
    bundle_js, search_json = serialize_outputs(bundle, search_index, minify=True if args.minify or True else False)

    bundle_path = os.path.join(DATA, "bundle.js")
    search_path = os.path.join(DATA, "search-index.json")

    if args.check:
        stale = sync_shared_to_data(check_only=True)
        if not os.path.exists(bundle_path) or open(bundle_path, encoding="utf-8").read() != bundle_js:
            stale.append("data/bundle.js")
        if not os.path.exists(search_path) or open(search_path, encoding="utf-8").read() != search_json:
            stale.append("data/search-index.json")
        if stale:
            print("Out of sync:", ", ".join(stale), file=sys.stderr)
            sys.exit(1)
        print("Bundle and search-index are in sync.")
        return

    sync_shared_to_data(check_only=False)
    bundle = build_bundle()
    search_index = build_search_index(bundle)
    bundle_js, search_json = serialize_outputs(bundle, search_index, minify=True if args.minify or True else False)

    with open(bundle_path, "w", encoding="utf-8") as f:
        f.write(bundle_js)
    with open(search_path, "w", encoding="utf-8") as f:
        f.write(search_json)

    print(f"Synced data/bundle.js ({len(bundle_js)} bytes) and data/search-index.json ({len(search_json)} bytes, {len(search_index)} items).")


if __name__ == "__main__":
    main()
