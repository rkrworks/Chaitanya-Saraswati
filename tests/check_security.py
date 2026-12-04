import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def main():
    errors = []

    vercel_path = os.path.join(ROOT, "vercel.json")
    if not os.path.exists(vercel_path):
        errors.append("Missing vercel.json")
    else:
        vdata = json.load(open(vercel_path, encoding="utf-8"))
        headers_found = set()
        for rule in vdata.get("headers", []):
            for h in rule.get("headers", []):
                headers_found.add(h.get("key", ""))
        req_headers = {
            "Content-Security-Policy",
            "Strict-Transport-Security",
            "X-Content-Type-Options",
            "X-Frame-Options",
            "Referrer-Policy",
            "Permissions-Policy",
        }
        missing = sorted(req_headers - headers_found)
        if missing:
            errors.append(f"vercel.json missing security headers: {missing}")

    env_ex = os.path.join(ROOT, ".env.example")
    if not os.path.exists(env_ex):
        errors.append("Missing .env.example")
    else:
        etxt = open(env_ex, encoding="utf-8").read()
        for var in ("SUPABASE_URL", "SUPABASE_ANON_KEY", "SUPABASE_SERVICE_ROLE_KEY"):
            if var not in etxt:
                errors.append(f".env.example missing {var}")

    gi_path = os.path.join(ROOT, ".gitignore")
    if not os.path.exists(gi_path):
        errors.append("Missing .gitignore")
    else:
        gi = open(gi_path, encoding="utf-8").read()
        for pat in (".env", ".env.local", ".vercel", "node_modules/"):
            if pat not in gi:
                errors.append(f".gitignore missing '{pat}'")

    client_files = [
        os.path.join(ROOT, "index.html"),
        os.path.join(ROOT, "404.html"),
        os.path.join(ROOT, "sw.js"),
        os.path.join(ROOT, "css", "styles.css"),
    ]
    for folder in ("pages", "js"):
        for r, _, fns in os.walk(os.path.join(ROOT, folder)):
            for fn in sorted(fns):
                if fn.endswith((".html", ".js")):
                    client_files.append(os.path.join(r, fn))

    jwt_rx = re.compile(r"\beyJ[A-Za-z0-9_-]{15,}\.[A-Za-z0-9_-]{15,}\.[A-Za-z0-9_-]{15,}\b")
    for cf in client_files:
        rel = os.path.relpath(cf, ROOT)
        txt = open(cf, encoding="utf-8").read()
        if "SUPABASE_SERVICE_ROLE_KEY" in txt or "service_role" in txt:
            errors.append(f"{rel}: leaks server-only service role reference")
        if jwt_rx.search(txt):
            errors.append(f"{rel}: contains hardcoded JWT token")

    sql_path = os.path.join(ROOT, "supabase", "migrations", "001_student_accounts_and_progress.sql")
    if not os.path.exists(sql_path):
        errors.append("Missing supabase/migrations/001_student_accounts_and_progress.sql")
    else:
        sql = open(sql_path, encoding="utf-8").read().lower()
        tables = re.findall(r"create\s+table\s+if\s+not\s+exists\s+public\.([a-z0-9_]+)", sql)
        if not tables:
            errors.append("SQL migration defines zero public tables")
        for tbl in tables:
            if f"alter table public.{tbl} enable row level security" not in sql:
                errors.append(f"SQL migration missing ENABLE ROW LEVEL SECURITY for {tbl}")
            if f"alter table public.{tbl} force row level security" not in sql:
                errors.append(f"SQL migration missing FORCE ROW LEVEL SECURITY for {tbl}")

    if errors:
        print("\n".join(errors), file=sys.stderr)
        sys.exit(1)
    print(f"Security gate passed (OWASP headers, .gitignore, zero client secrets across {len(client_files)} files, RLS enforced on {len(tables)} tables).")


if __name__ == "__main__":
    main()
