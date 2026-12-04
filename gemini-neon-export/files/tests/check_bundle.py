import os
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SYNC_SCRIPT = os.path.join(ROOT, "scripts", "sync-bundle.py")


def main():
    res = subprocess.run([sys.executable, SYNC_SCRIPT, "--check"], capture_output=True, text=True)
    if res.returncode != 0:
        print(res.stderr or res.stdout, file=sys.stderr)
        sys.exit(res.returncode)
    print(res.stdout.strip())


if __name__ == "__main__":
    main()
