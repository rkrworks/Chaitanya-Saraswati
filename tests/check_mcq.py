import json
import os
import sys
import time

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, "data")


def validate_question(q, file_label, valid_units, seen_ids, errors):
    req = ["id", "unit", "topic", "difficulty", "source", "question", "options", "answer", "explanation"]
    for k in req:
        if k not in q:
            errors.append(f"{file_label}: question missing key '{k}'")
            return
    qid = q["id"]
    if qid in seen_ids:
        errors.append(f"{file_label}: duplicate id '{qid}'")
    seen_ids.add(qid)
    if not isinstance(q["unit"], int) or q["unit"] not in valid_units:
        errors.append(f"{file_label} ({qid}): invalid unit {q['unit']}")
    if q["difficulty"] not in ("Easy", "Medium", "Hard"):
        errors.append(f"{file_label} ({qid}): invalid difficulty '{q['difficulty']}'")
    if not isinstance(q["source"], str) or not q["source"].strip():
        errors.append(f"{file_label} ({qid}): empty source")
    opts = q["options"]
    if not isinstance(opts, list) or len(opts) != 4 or len(set(opts)) != 4 or any(not str(o).strip() for o in opts):
        errors.append(f"{file_label} ({qid}): options must be 4 unique non-empty strings")
    ans = q["answer"]
    if not isinstance(ans, int) or isinstance(ans, bool) or ans < 0 or ans > 3:
        errors.append(f"{file_label} ({qid}): answer must be integer 0..3")
    if not isinstance(q["explanation"], str) or not q["explanation"].strip():
        errors.append(f"{file_label} ({qid}): empty explanation")


def main():
    t0 = time.time()
    courses = json.load(open(os.path.join(DATA, "courses.json"), encoding="utf-8"))["courses"]
    errors = []
    total_mcqs = 0
    total_rev = 0

    for c in courses:
        code = c["code"]
        u_data = json.load(open(os.path.join(DATA, "units", f"{code}.json"), encoding="utf-8"))
        valid_units = {u["unit"] for u in u_data["units"]}

        mcq_data = json.load(open(os.path.join(DATA, "mcq", f"{code}.json"), encoding="utf-8"))
        seen_mcq = set()
        for q in mcq_data["questions"]:
            validate_question(q, f"mcq/{code}.json", valid_units, seen_mcq, errors)
            total_mcqs += 1

        rev_data = json.load(open(os.path.join(DATA, "revision", f"{code}.json"), encoding="utf-8"))
        seen_rev = set()
        for q in rev_data["questions"]:
            validate_question(q, f"revision/{code}.json", valid_units, seen_rev, errors)
            total_rev += 1

    if errors:
        print("\n".join(errors), file=sys.stderr)
        sys.exit(1)
    elapsed = round((time.time() - t0) * 1000, 1)
    print(f"MCQ & Revision integrity passed ({total_mcqs} MCQs, {total_rev} revision Qs) in {elapsed}ms.")


if __name__ == "__main__":
    main()
