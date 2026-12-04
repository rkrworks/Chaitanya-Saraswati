import argparse
import os
import shutil
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BRIDGE_DIR = os.path.join(ROOT, "packages", "platform-bridge")
CORE_DIR = os.path.join(ROOT, "packages", "web-core")
SHARED_DATA_DIR = os.path.join(ROOT, "packages", "shared-data")


def sync_bridge_and_registry():
    parts = [
        os.path.join(BRIDGE_DIR, "adapters", "web.js"),
        os.path.join(BRIDGE_DIR, "adapters", "capacitor.js"),
        os.path.join(BRIDGE_DIR, "adapters", "tauri.js"),
        os.path.join(BRIDGE_DIR, "platform-bridge.js"),
    ]
    bundle_src = "\n".join(open(p, encoding="utf-8").read().strip() for p in parts) + "\n"
    out_bridge = os.path.join(ROOT, "js", "platform-bridge.js")
    with open(out_bridge, "w", encoding="utf-8") as f:
        f.write(bundle_src)

    core_css_dir = os.path.join(CORE_DIR, "css")
    core_js_dir = os.path.join(CORE_DIR, "js")
    if os.path.exists(core_css_dir):
        shutil.rmtree(core_css_dir)
    if os.path.exists(core_js_dir):
        shutil.rmtree(core_js_dir)
    shutil.copytree(os.path.join(ROOT, "css"), core_css_dir)
    shutil.copytree(os.path.join(ROOT, "js"), core_js_dir)

    if os.path.exists(SHARED_DATA_DIR):
        shutil.rmtree(SHARED_DATA_DIR)
    os.makedirs(SHARED_DATA_DIR, exist_ok=True)
    for root_dir, _, files in os.walk(os.path.join(ROOT, "data")):
        for fn in sorted(files):
            if not fn.endswith(".json") or fn == "search-index.json":
                continue
            src = os.path.join(root_dir, fn)
            rel = os.path.relpath(src, os.path.join(ROOT, "data"))
            dst = os.path.join(SHARED_DATA_DIR, rel)
            os.makedirs(os.path.dirname(dst), exist_ok=True)
            shutil.copy2(src, dst)


def copy_dist(dest_dir, include_heavy=True):
    if os.path.exists(dest_dir):
        shutil.rmtree(dest_dir)
    os.makedirs(dest_dir, exist_ok=True)
    for top in ["index.html", "404.html", "manifest.webmanifest", "sw.js", "sitemap.xml", "robots.txt"]:
        src = os.path.join(ROOT, top)
        if os.path.exists(src):
            shutil.copy2(src, os.path.join(dest_dir, top))
    folders = ["css", "js", "build", "pages", "data", "assets", "legal"]
    if include_heavy:
        folders.extend(["materials", "pyq"])
    for fld in folders:
        src = os.path.join(ROOT, fld)
        if os.path.isdir(src):
            shutil.copytree(src, os.path.join(dest_dir, fld))


def main():
    parser = argparse.ArgumentParser(description="Build & synchronize Chaitanya Saraswati monorepo targets")
    parser.add_argument("--target", choices=["all", "root", "web", "mobile", "desktop"], default="root")
    parser.add_argument("--skip-heavy", action="store_true", help="Omit 465MB materials archive when assembling scratch build dir")
    args = parser.parse_args()

    sync_bridge_and_registry()
    subprocess.run([sys.executable, os.path.join(ROOT, "scripts", "sync-bundle.py")], check=True)

    include_heavy = not args.skip_heavy
    if args.target in ("web", "all"):
        copy_dist(os.path.join(ROOT, "apps", "web", "dist"), include_heavy=include_heavy)
    if args.target in ("mobile", "all"):
        copy_dist(os.path.join(ROOT, "apps", "mobile", "www"), include_heavy=include_heavy)
    if args.target in ("desktop", "all"):
        copy_dist(os.path.join(ROOT, "apps", "desktop", "dist"), include_heavy=include_heavy)
    print(f"Platform sync completed for target='{args.target}'.")


if __name__ == "__main__":
    main()
