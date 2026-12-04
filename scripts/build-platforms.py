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

    reg_src = os.path.join(CORE_DIR, "js", "feature-registry.js")
    shutil.copy2(reg_src, os.path.join(ROOT, "js", "feature-registry.js"))

    os.makedirs(os.path.join(CORE_DIR, "css"), exist_ok=True)
    os.makedirs(os.path.join(CORE_DIR, "js"), exist_ok=True)
    shutil.copy2(os.path.join(ROOT, "css", "styles.css"), os.path.join(CORE_DIR, "css", "styles.css"))
    for fn in sorted(os.listdir(os.path.join(ROOT, "js"))):
        if fn.endswith(".js") and fn not in ("platform-bridge.js", "feature-registry.js"):
            shutil.copy2(os.path.join(ROOT, "js", fn), os.path.join(CORE_DIR, "js", fn))


def copy_dist(dest_dir, include_heavy=True):
    if os.path.exists(dest_dir):
        shutil.rmtree(dest_dir)
    os.makedirs(dest_dir, exist_ok=True)
    for top in ["index.html", "404.html", "manifest.webmanifest", "sw.js", "sitemap.xml", "robots.txt"]:
        src = os.path.join(ROOT, top)
        if os.path.exists(src):
            shutil.copy2(src, os.path.join(dest_dir, top))
    folders = ["css", "js", "pages", "data", "assets", "legal"]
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
