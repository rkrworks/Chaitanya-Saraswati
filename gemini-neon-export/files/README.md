# Chaitanya Saraswati — CBIT BE/B.Tech Semester-1 Study Portal (R26)

[![Chaitanya Saraswati CI](https://github.com/rkrworks/chaitanya-saraswati/actions/workflows/ci.yml/badge.svg)](https://github.com/rkrworks/chaitanya-saraswati/actions/workflows/ci.yml)

Offline-capable static study portal for **Chaitanya Bharathi Institute of Technology (Autonomous), Hyderabad** — BE/B.Tech Semester-1 students (CSE / IT / CIC / CSM / CSE-IoT / AI&DS), grounded directly in the official **R26 Scheme of Instruction & Syllabi (AY 2026–27)**.

## What Is Included (v2.0.0 — 100-Feature Upgrade)
- **10 Complete Semester-1 Courses** (5 Theory + 5 Practicals · **20.5 Credits** · **27 Clock Hours/Week**)
- **Active Learning & Subject Tools**:
  - **Spaced-Repetition Flashcard Deck** (Leitner boxes 1–5, Spacebar flip, `localStorage` scheduling)
  - **Interactive Formula Sheet Filter** with one-click copy (`26MTC01`, `26PYC01`, `26ECC40`)
  - **Header Pomodoro Study Timer** (25/5 focus & break sessions logged per course)
  - **Unit Personal Notes Pad**, **Bookmark & Star System**, and **Collapsible Step-by-Step Worked Examples**
  - **C Syntax Highlighter** (`26CSC01`, `26CSC02`), **AutoCAD Command Lookup** (`26MEC02`), **4-Band Resistor & Zener Calculator** (`26ECC40`/`26ECC41`), **WPM Reading Comprehension Timer** (`26EGC01`)
  - **Lab Viva Flash-Drill**, **Experiment Progress Tracker**, and **Interactive Observation Table CSV Exporter** on all 5 practical courses
- **Quizzes, Revision Tests & Analytics**:
  - **400 Verified MCQs** with Question & Option Shuffling, **Custom Multi-Unit Quiz Builder** (10–40 Qs), **Confidence-Based Marking** (Sure/Guess), **Wrong-Answer-Only Retake**, **MCQ Flagging**, and **Full Keyboard Quiz Navigation** (`1`–`4`, `J`/`K`, `Ctrl+Enter`)
  - **Timed Revision Tests** with **Strict Exam Simulation Mode** (Question Palette Navigator + auto-submit at 00:00)
  - **Progress Dashboard** featuring **35-Unit Accuracy Heatmap**, **Study Streak & Daily Goal**, **CBIT R26 SGPA Predictor (20.5 credits)**, **7/14-Day Pre-Exam Study Planner**, **Course Readiness Score**, **CO–PO Attainment Self-Tracker**, and **JSON Import/Merge + 35-bit `CS1-XXXXXXX` Sync Code**
- **PYQ Archive & Study Utilities**:
  - **14 Official CBIT R20/R22 PYQs + 5 R26 Sample Papers**, **Unit Frequency Analyzer**, **Side-by-Side Split PDF Viewer**, **Regulation Diff Viewer**, **3-Hour SEE Mock Timer**, and **Printable Official CBIT Exam Sheet Generator**
- **Navigation, Accessibility & Offline PWA**:
  - **Command Palette (`Ctrl+K`)** with fuzzy typo tolerance & XSS-safe highlighting, **Keyboard Shortcut Cheatsheet (`?`)**, **Breadcrumbs**, **Sticky Unit TOC**, **Deep-Linkable `#unit-N` / `#qb-*` URLs**
  - **3 Themes** (Light, Dark, WCAG AAA High-Contrast), **A-/A/A+/A++ Text Scaling**, **Dyslexia Spacing Mode**, **Reduce Motion**, **Compact Density**, **A4 Print Stylesheets**
  - **PWA Manifest (`manifest.webmanifest`) + Service Worker (`sw.js`)**, **Per-Course Lazy Data Loading on HTTP** (>70% initial payload reduction), **`file://` Offline Bundle**, **Content Authoring Studio (`pages/studio.html`)**, and **Styled `404.html`**

## How to Run Offline
1. Unzip `chaitanya-saraswati.zip` or clone the repository.
2. Double-click `index.html` to open directly in Chrome, Edge, Firefox, or Safari (`file://` loads `data/bundle.js` with zero CORS errors).
3. Over `http://` / `https://` (GitHub Pages), the portal lazy-loads only the active course JSON files and registers `sw.js` for full offline caching.

## Content Authoring & Build Scripts
- Sync `data/bundle.js` and `data/search-index.json` after editing `/data/*.json`:
  ```bash
  python3 scripts/sync-bundle.py
  python3 scripts/sync-bundle.py --check
  ```
- Build optional minified production bundle into `dist/`:
  ```bash
  python3 scripts/build-dist.py
  ```

## Automated Test Suite & CI
Run all quality gates locally (same suite executed by `.github/workflows/ci.yml`):
```bash
python3 tests/check_links.py
python3 tests/check_mcq.py
python3 tests/check_syllabus.py
python3 tests/check_taste.py
python3 tests/check_contrast.py
python3 tests/check_bundle.py
python3 tests/check_schemas_and_seo.py
node tests/check_js.mjs
node tests/test_dom.mjs
```
