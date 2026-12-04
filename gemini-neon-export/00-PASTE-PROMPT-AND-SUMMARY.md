# Chaitanya Saraswati — Complete Session Changelog & Paste-Ready Context for Gemini Neon

**Repository:** `rkrworks/Chaitanya-Saraswati` (CBIT BE/B.Tech Semester-1 Study Portal — R26 Scheme, AY 2026–27)  
**Latest Commit:** `c5946b3` (`main`) · **Version:** `3.5.1`

This archive mirrors every current source file, configuration, test suite, script, schema, data bundle, asset, native desktop/mobile wrapper, official PYQ PDF, and the 3 new Communicative English (`26EGC01`) Unit III–V Study Guide PDFs (`< 20 MB` total compressed zip; the remaining 183 bulk `materials/` binaries totaling 465 MB are cataloged with exact paths and sizes in `02-MATERIALS-AND-GENERATED-INDEX.txt`).

---

## Timeline of All Changes Completed in This Session (`5abdaf9` → `c5946b3`)

### 1. v2.0.0 — 100-Feature Upgrade & Offline Dual-Mode Portal
- **Dual-Mode Loader (`js/common.js`, `scripts/sync-bundle.py`)**: Works both on HTTP (`fetch` lazy-loading per course + `data/search-index.json`) and double-clicked over `file://` (`data/bundle.js`).
- **Storage & Active Learning (`cs_progress_v1`)**: `Ctrl+K` / `Cmd+K` Command Palette, `?` shortcut modal, Header Pomodoro timer (`25:00`/`5:00`), `CS1-XXXXXXX` 35-bit sync code, Study Streaks, Daily Goal, Bookmarks, Unit Notes Pad, Leitner Spaced-Repetition Flashcards, Formula Drawer, C Syntax Highlighter, AutoCAD Command Lookup, Resistor/Zener Calculator, WPM Timer, Lab Viva Drill, Observation Table CSV Exporter, Strict Exam Mode, PYQ Split Viewer, Sample Paper Generator, SGPA Predictor, and Authoring Studio (`pages/studio.html`).

### 2. Google Drive Materials Database & v3.0.0 Unit-Wise Audit, Accounts & Security
- **Audited Study Materials (`pages/materials.html`, `materials/`, `data/materials/index.json`)**: Deduplicated & classified `183` Drive materials (`186` total now), generated `34` PDF previews for `.ppt`/`.pptx`/`.doc`/`.docx`/`.xlsx`, relocated misfiled files, and embedded unit-wise Study Materials drawers inside `#unit-1`..`#unit-5` cards (`js/subject.js`) with Read/Unread tracking.
- **Full-Stack Student Accounts & Security (`api/`, `supabase/`, `pages/account.html`, `js/auth.js`, `js/cloud-sync.js`, `vercel.json`)**: Supabase Postgres schema with strict RLS on 4 tables, Vercel serverless `/api/*` endpoints, deterministic timestamp merge (`api/_lib/merge.js`), offline mutation queue, OWASP/CSP security headers (`vercel.json`), `tests/check_security.py`, and `tests/test_sync_merge.mjs`.

### 3. v3.1.0 — Mobile-First Reading, Thumb Navigation & Offline PDF.js Canvas Reader
- Added thumb-first bottom nav (`<= 720px`), `env(safe-area-inset-*)`, `>= 16px` mobile inputs, `>= 44px` tap targets, swipeable flashcards, vendored offline `assets/vendor/pdfjs/`, full-screen canvas reader (`js/mobile-reader.js`) with Night invert, Focus Mode, Auto-Resume (`cs_resume_reading_v1`), per-course `cs-offline-materials-v1` offline packs, and `tests/test_mobile.mjs` (`320px`–`430px`).

### 4. v3.2.0 — Exam-Eve Panic Mode, STEM Simulators, Mistake Vault & Daily 5
- Added `pages/cram.html` (`js/cram.js`), 4 interactive client-side simulators (`js/simulators.js`: Numerical Methods Stepper for `26MTC01`, C Memory Visualizer for `26CSC01`/`02`, Quantum Gate & Bloch Sphere for `26PYC01`, Rectifier & Sensor Explorer for `26ECC40`/`41`), Mistake Vault + R26 Grade/Attendance Safe-Zone calculators (`pages/progress.html`), Canvas PNG shareable cards, Web Speech readouts, and Daily 5 challenge (`js/home.js`).

### 5. v3.3.0 & v3.4.0 — Multi-Platform Monorepo & PC/Mobile App Download Hub
- Refactored canonical data, bridges, and UI into `packages/` (`shared-data`, `platform-bridge`, `web-core`) and `apps/` (`web`, `mobile` Capacitor Android/iOS, `desktop` Tauri v2 Windows/macOS/Linux), plus `legal/`, `store-assets/`, `scripts/build-platforms.py`, `scripts/generate_store_assets.py`, `.github/workflows/build-*.yml`, and `tests/test_platform_bridge.mjs`.
- Built `pages/downloads.html` + `js/downloads.js` with OS auto-detection (`.exe`/`.msi`, `.dmg`, `.AppImage`/`.deb`/`.rpm`, `.apk`/`.aab`, iOS/PWA, Portable ZIP), wired `"Download Apps"` across top nav, drawer, footer, Home strip, and `sw.js`, and fixed CI/Vercel deployment issues (`e7f97f2`, `d50a790`).

### 6. `26EGC01` Unit III–V Study Guide PDFs & Interactive 3D Flashcards (`d5f11bb`)
- Added `materials/26EGC01/unit3_introduction_to_writing_skills.pdf`, `unit4_professional_writing_skills.pdf`, and `unit5_engineering_report_writing.pdf` under `26EGC01` (`mat-184`..`mat-186`, `186` total files) with Unit badges, topic summaries, **View PDF**, and **Download** buttons in `pages/materials.html` and `pages/26EGC01.html`.
- Built dedicated `Flashcards (45)` tab on `pages/26EGC01.html` (`data/flashcards-26egc01.js`, `js/egc-flashcards.js`, `css/styles.css`): CSS `rotateY(180deg)` 3D flip, Unit III/IV/V filters, Shuffle, `Space` + `Left`/`Right` keyboard navigation, `Got It (Mastered)` / `Review Again` persistence (`cs_egc01_flashcards_v1` + `CS.saveProgress`), Mastery bar, and Reset Progress.

### 7. v3.5.1 — Visual Refresh: Warm Paper + Ink-Teal + Ochre Palette (`c5946b3`)
- Restyled `css/styles.css` Light (`#faf7f2`, `#f1ece3`, `#ffffff`, `#1c2b30`, `#1f5f5b`, `#b7791f`/`#8a5a12`), Dark (`#12191c`, `#1a2428`, `#202c31`, `#e8eef0`, `#5cc2b5`, `#e0a94a`), and High-Contrast (`#ffffff`/`#000000`/`#004c54`) tokens; removed magenta/maroon values, gradient washes, and card box-shadows while passing Taste Skill, WCAG Contrast, JS linter, Link/Bundle checks, and DOM/Mobile headless Chromium suites across `320px`–`1440px` + `file://`.
