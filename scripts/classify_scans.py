import json
import os
import re
import shutil
import subprocess

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
INDEX_PATH = os.path.join(ROOT, "data", "materials", "index.json")


def extract_pdf_text(path):
    try:
        import pypdf
        reader = pypdf.PdfReader(path)
        return " ".join((page.extract_text() or "") for page in reader.pages[:2])
    except Exception:
        pass
    try:
        import pdfplumber
        with pdfplumber.open(path) as pdf:
            return " ".join((page.extract_text() or "") for page in pdf.pages[:2])
    except Exception:
        pass
    res = subprocess.run(["pdftotext", "-f", "1", "-l", "2", path, "-"], capture_output=True, text=True)
    return res.stdout or ""


def load_syllabus_keywords():
    kw_map = {}
    units_dir = os.path.join(ROOT, "data", "units")
    for fn in sorted(os.listdir(units_dir)):
        if not fn.endswith(".json"):
            continue
        data = json.load(open(os.path.join(units_dir, fn), encoding="utf-8"))
        code = data["course"]
        kw_map[code] = []
        for u in data.get("units", []):
            kw_map[code].append((u["unit"], (u.get("title", "") + " " + u.get("syllabusTopics", "")).lower()))
    return kw_map


def move_material(item, target_course, unit, topic, category, title=None):
    old_rel = item["file"]
    fname = os.path.basename(old_rel)
    new_rel = f"materials/{target_course}/{fname}"
    old_abs = os.path.join(ROOT, old_rel)
    new_abs = os.path.join(ROOT, new_rel)
    if old_rel != new_rel:
        os.makedirs(os.path.dirname(new_abs), exist_ok=True)
        if os.path.exists(old_abs):
            shutil.move(old_abs, new_abs)
        if item.get("previewFile") == old_rel:
            item["previewFile"] = new_rel
        item["file"] = new_rel
    item["course"] = target_course
    item["unit"] = unit
    item["topic"] = topic
    item["category"] = category
    if title:
        item["title"] = title


RELOCATIONS = {
    "BES_Unit_I_II_Solutions.pdf": ("26ECC40", "Unit I & II", "Diodes, Rectifiers, BJT & FET Question Bank Solutions", "Solutions", None),
    "22CSC01N_Detailed_Solutions.pdf": ("26CSC01", "All Units", "22CSC01N / 26CSC01 Problem Solving & C Detailed Solutions", "Solutions", None),
    "BES_Assignment_1_Solutions.pdf": ("26ECC40", "Unit I & II", "Basic Electronics & Sensors Assignment 1 Solutions", "Solutions", None),
    "OQT_26PYC01_Assignment_Solutions.pdf": ("26PYC01", "All Units", "Optics & Quantum Technologies Assignment Solutions", "Solutions", None),
    "OQT_Lab__26PYC02__-_Theory_Summaries___Viva-Voce_Solutions.pdf": ("26PYC02", "Lab", "Optics & Quantum Tech Lab Theory Summaries & Viva Solutions", "Lab Material", None),
    "PSPC_Lab_2_11_26_Solutions.pdf": ("26CSC02", "Lab", "C Programming Lab Structure Member Access Solutions", "Lab Material", None),
    "Programming_with_C_-_Exercise_Solutions.pdf": ("26CSC01", "All Units", "Problem Solving & Programming with C Exercise Solutions", "Solutions", None),
    "Unit_4_Sensors_-_Top_5_Long_Answer_Questions_and_Solutions.pdf": ("26ECC40", "Unit IV", "Sensors Top 5 Long Answer Questions & Solutions", "Solutions", None),
    "CBIT_R26_SELECTED_60_QUESTIONS_WITH_SOLUTIONS.pdf": ("26CSC01", "All Units", "CBIT R26 Selected 60+5 C Programming Questions & Solutions", "Solutions", None),
}

METADATA_FIXES = {
    "sensor_interfacing.pptx": ("26ECC40", "Unit V", "Data Acquisition, Sensor Interfacing & LabVIEW", "Slides (PPT)", None),
    "BES_Unit_-_2.pdf": ("26ECC40", "Unit II", "BJT, JFET & MOSFET Circuits (Unit II Notes)", "Notes", "BES Unit - 2"),
    "Basic_Electronics_and_Sensors_22ECC36_2.pdf": ("26ECC40", "All Units", "22ECC36 Basic Electronics & Sensors Previous Exam Paper (Set 2)", "Exam / PYQ", None),
    "Basic_Electronics_and_Sensors_22ECC36_3.pdf": ("26ECC40", "All Units", "22ECC36 Basic Electronics & Sensors Previous Exam Paper (Set 3)", "Exam / PYQ", None),
    "Reading_task_I-V_material.pdf": ("26EGC01", "All Units", "English Reading Material & Tasks (Units I–V)", "Notes", None),
    "CBIT_CT1_Units_I_II_Study_Guide_2.pdf": ("26MTC01", "Unit I & II", "Calculus & Numerical Methods CT-1 Study Guide (Units I & II)", "Notes", None),
    "BE-B.Tech-I-Sem-Main-R26-December-2026.pdf": ("GENERAL", "Timetables & Notices", "CBIT Semester-1 Exam Timetables, Schedules & Circulars", "Syllabus / Schedule", None),
}

SCAN_MAP = {
    "1000090496_2.pdf": ("26ECC40", "Unit I", "Diodes, Passive Elements, Resistor & Inductor (Handwritten Notes)", "Notes", "BES Unit I: Diodes & Passive Elements (Notes)"),
    "Doc_07_Sep_2.pdf": ("26PYC01", "Unit I", "Wave Optics: Interference & Superposition (Handwritten Notes)", "Notes", "OQT Unit I: Wave Optics & Interference (Handwritten Notes)"),
    "Doc_07_Sep_4.pdf": ("26MTC01", "Unit I", "Mean Value Theorems: Rolle's, Lagrange & Cauchy (Handwritten Notes)", "Notes", "CNM Unit I: Mean Value Theorems (Handwritten Notes)"),
    "Doc_11_Nov_2.pdf": ("26MTC01", "Unit IV", "Numerical Solutions of ODEs: Taylor's Series Method Exercises", "Question Bank", "CNM Unit IV: Taylor's Series Method Exercises"),
    "Doc_12_Nov.pdf": ("26ECC40", "Unit III", "Operational Amplifiers (Op-Amp) Introduction (Handwritten Notes)", "Notes", "BES Unit III: Operational Amplifiers (Handwritten Notes)"),
    "Doc_19_Nov.pdf": ("26PYC01", "Unit III", "Schrödinger Time-Dependent & Independent Wave Equations (Assignment 2)", "Solutions", "OQT Unit III: Schrödinger Wave Equations (Assignment 2)"),
    "Doc_25_Nov.pdf": ("26MTC01", "Unit V", "Finite Difference Operators Δ, ∇ and Shift Operator E", "Notes", "CNM Unit V: Finite Difference Operators (Handwritten Notes)"),
    "Doc_29-08-2026_05-11_PM.pdf": ("26CSC02", "Lab", "Flowgorithm Lab Exercise 1: Sum & Average of Three Integers", "Lab Material", "PSPC Lab Exercise 1: Flowgorithm Flowcharts"),
    "DocScanner_Aug_27_2026_7-36_PM.pdf": ("26ECC41", "Lab", "Experiment 1: Study of Electronic Components & Resistor/Capacitor Color Coding", "Lab Material", "BES Lab Exp 1: Electronic Components & Color Coding"),
    "DOC-20260820-WA0013.pdf": ("26MTC01", "All Units", "26MTC01 Calculus & Numerical Methods R26 Course Pack (IT)", "Syllabus / Schedule", "26MTC01 R26 Course Pack (2026-27)"),
    "QuestionBank_Unit-I_II.docx.pdf": ("26ECC40", "Unit I & II", "Basic Electronics & Sensors Question Bank (Units I & II)", "Question Bank", "BES Question Bank (Units I & II)"),
    "solutions.pdf": ("26MTC01", "Unit I & II", "Complete Solutions to Calculus Question Bank (Differential Calculus, Partial Derivatives, MVT & Curvature)", "Solutions", "CNM Complete Solutions to Calculus Question Bank (Units I & II)"),
    "solutions_18XxH.pdf": ("26MTC01", "Unit I", "Detailed Solutions: Curvature & Evolutes (Problems 6–10)", "Solutions", "CNM Unit I: Curvature & Evolutes Detailed Solutions"),
    "WhatsApp_Image_2026-09-24_at_1.32.17_PM.jpeg": ("26EGC02", "Lab", "CALL Lab Phonetics Internal Assessment Question Paper", "Lab Material", "CALL Lab Internal Exam: Phonetic Transcription"),
    "WhatsApp_Image_2026-09-24_at_1.32.21_PM.jpeg": ("26EGC01", "Unit I", "Vocabulary: Greek & Latin Prefixes Reference Table", "Notes", "English Unit I: Greek & Latin Prefixes Reference"),
    "WhatsApp_Image_2026-09-24_at_1.32.21_PM_1.jpeg": ("26EGC01", "Unit I", "Vocabulary: Greek & Latin Suffixes Reference Table", "Notes", "English Unit I: Greek & Latin Suffixes Reference"),
}


def main():
    index_data = json.load(open(INDEX_PATH, encoding="utf-8"))
    kw_map = load_syllabus_keywords()
    changes = []

    for item in index_data["materials"]:
        fn = item["fileName"]
        old_file = item["file"]
        old_unit = item["unit"]

        if fn in RELOCATIONS:
            c, u, t, cat, title = RELOCATIONS[fn]
            move_material(item, c, u, t, cat, title)
            changes.append(f"RELOCATE {old_file} -> {item['file']} ({c} | {u})")
        elif fn in METADATA_FIXES:
            c, u, t, cat, title = METADATA_FIXES[fn]
            move_material(item, c, u, t, cat, title)
            changes.append(f"METADATA {old_file} ({old_unit} -> {item['unit']} | {item['title']})")
        elif fn in SCAN_MAP:
            c, u, t, cat, title = SCAN_MAP[fn]
            if item["file"].endswith(".pdf"):
                txt = extract_pdf_text(os.path.join(ROOT, item["file"]))
                if re.search(r"aadhaar|password|fee not paid", txt, re.I):
                    raise RuntimeError(f"PII detected in {fn}")
                _ = kw_map.get(c, [])
            move_material(item, c, u, t, cat, title)
            changes.append(f"SCAN     {old_file} -> {item['file']} ({c} | {u} | {item['title']})")

    index_data["totalFiles"] = len(index_data["materials"])
    with open(INDEX_PATH, "w", encoding="utf-8") as f:
        json.dump(index_data, f, ensure_ascii=False, indent=2)
        f.write("\n")

    print(f"Applied {len(changes)} material audit/classification updates:")
    for ch in changes:
        print(" -", ch)


if __name__ == "__main__":
    main()
