import json
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def main():
    data = json.load(open(os.path.join(ROOT, "data", "courses.json"), encoding="utf-8"))
    courses = data["courses"]
    errors = []

    if len(courses) != 10:
        errors.append(f"Expected 10 courses, got {len(courses)}")
    theory = [c for c in courses if c["type"] == "Theory"]
    practicals = [c for c in courses if c["type"] == "Practical"]
    if len(theory) != 5:
        errors.append(f"Expected 5 theory courses, got {len(theory)}")
    if len(practicals) != 5:
        errors.append(f"Expected 5 practical courses, got {len(practicals)}")

    total_credits = sum(c["credits"] for c in courses)
    total_hours = sum(c["hours"] for c in courses)
    if abs(total_credits - 20.5) > 1e-6:
        errors.append(f"Expected 20.5 total credits, got {total_credits}")
    if total_hours != 27:
        errors.append(f"Expected 27 total clock hours, got {total_hours}")

    for c in courses:
        headers = c["copo"]["headers"]
        for row in c["copo"]["rows"]:
            if len(row["vals"]) != len(headers):
                errors.append(f"{c['code']} CO-PO row {row['co']}: {len(row['vals'])} vals != {len(headers)} headers")

    if errors:
        print("\n".join(errors), file=sys.stderr)
        sys.exit(1)
    print("Syllabus credits (20.5), hours (27), counts (5+5=10), and CO-PO matrix invariants passed.")


if __name__ == "__main__":
    main()
