import json, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, "data")

bundle = {
    "courses": json.load(open(os.path.join(DATA, "courses.json"), encoding="utf-8")),
    "pyq": json.load(open(os.path.join(DATA, "pyq/index.json"), encoding="utf-8")),
    "units": {},
    "mcq": {},
    "revision": {}
}

for c in bundle["courses"]["courses"]:
    code = c["code"]
    bundle["units"][code] = json.load(open(os.path.join(DATA, f"units/{code}.json"), encoding="utf-8"))
    bundle["mcq"][code] = json.load(open(os.path.join(DATA, f"mcq/{code}.json"), encoding="utf-8"))
    bundle["revision"][code] = json.load(open(os.path.join(DATA, f"revision/{code}.json"), encoding="utf-8"))

with open(os.path.join(DATA, "bundle.js"), "w", encoding="utf-8") as f:
    f.write("window.CS_DATA = ")
    json.dump(bundle, f, ensure_ascii=False, separators=(",", ":"))
    f.write(";\n")

print("Synced data/bundle.js from /data JSON files.")
