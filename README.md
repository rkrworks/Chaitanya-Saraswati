# Chaitanya Saraswati — CBIT BE/B.Tech Semester-1 Study Portal (R26)

Offline-capable static study portal for **Chaitanya Bharathi Institute of Technology (Autonomous), Hyderabad** — BE/B.Tech Semester-1 students (CSE / IT / CIC / CSM / CSE-IoT / AI&DS), grounded directly in the official **R26 Scheme of Instruction & Syllabi (AY 2026–27)**.

## What Is Included
- **10 Complete Semester-1 Courses** (5 Theory + 5 Practicals · **20.5 Credits** · **27 Clock Hours/Week**)
- **CO–PO–PSO Articulation Matrices** rendered directly from the official R26 PDF
- **Unit Notes & Lab Manuals**: Summaries, key concepts/formulas, worked examples, Quick Glance recall boxes, full experiment lists, viva questions, and observation table templates
- **Question Banks**: 95 unit-tagged Short Answer, Long Answer, and Numerical questions with difficulty filters and answer hints
- **MCQ Quizzes**: **400 verified MCQs** (12 per unit for Theory courses, 10 per module for Practical courses) with instant explanations, timing, and `localStorage` scoring
- **Timed Revision Tests**: Mixed 20–25 question full-syllabus timed exams with automated "Topics to Revise" reports
- **PYQ Archive**: 14 official CBIT R20/R22 Semester-1 PDFs mapped to R26 units + 5 clearly labeled R26 sample papers
- **Global Search, Quick Glance Printable Sheets, Progress Dashboard, Light/Dark Mode**
- **Source Analysis Report**: `docs/analysis_report.md` documenting syllabus gaps and source inconsistencies

## How to Run Offline
1. Unzip `chaitanya-saraswati.zip`.
2. Double-click `index.html` to open directly in Chrome, Edge, Firefox, or Safari.
3. No backend, no login, no internet connection, and no build step required.

## How to Add Content or Official PYQs
1. Edit any canonical JSON file under `data/` (`courses.json`, `units/<CODE>.json`, `mcq/<CODE>.json`, `revision/<CODE>.json`, `pyq/index.json`).
2. Drop new official PYQ PDFs into `pyq/<COURSE_CODE>/` and add an entry to `data/pyq/index.json`.
3. Run `python3 scripts/sync-bundle.py` to refresh `data/bundle.js` so offline `file://` double-click mode reflects your edits immediately.

## Git Setup & Push to GitHub
```bash
git init
git add .
git commit -m "Initial commit: Chaitanya Saraswati Sem-1 portal"
git branch -M main
git remote add origin https://github.com/rkrworks/chaitanya-saraswati.git
git push -u origin main
```

## Deploy on GitHub Pages
1. Open your repository on GitHub (`https://github.com/rkrworks/chaitanya-saraswati`).
2. Go to **Settings → Pages**.
3. Under **Build and deployment → Source**, select **Deploy from a branch**.
4. Choose branch **`main`** and folder **`/ (root)`**, then click **Save**.
5. Your portal will be live at `https://rkrworks.github.io/chaitanya-saraswati/` within 1–2 minutes.
