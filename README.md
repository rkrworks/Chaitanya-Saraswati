# Chaitanya Saraswati — CBIT BE/B.Tech Semester-1 Study Portal (R26)

[![Chaitanya Saraswati CI](https://github.com/rkrworks/chaitanya-saraswati/actions/workflows/ci.yml/badge.svg)](https://github.com/rkrworks/chaitanya-saraswati/actions/workflows/ci.yml)

Offline-capable static & optional cloud-synced study portal for **Chaitanya Bharathi Institute of Technology (Autonomous), Hyderabad** — BE/B.Tech Semester-1 students (CSE / IT / CIC / CSM / CSE-IoT / AI&DS), grounded directly in the official **R26 Scheme of Instruction & Syllabi (AY 2026–27)**.

## What Is Included (v3.6.0 — Stability, Sync Conflict Review & Active Study Tools)
- **Sync Integrity & Durable Rate Limiting**: Conditional `revision` compare-and-set (`409` conflict payload + `23505` insert-race retry) in `api/progress/sync.js`, client-side **Sync Conflict Review** modal (`js/cloud-sync.js`) for resolving device vs. cloud divergences, and PostgreSQL RPC rate limiting (`supabase/migrations/002_rate_limits.sql` with documented warm-instance fallback when `SUPABASE_SERVICE_ROLE_KEY` is unconfigured).
- **Zero Silent Failures & Feature Visibility**: Eliminated empty `catch` blocks across client/bridge code via `CS.reportError` + `window.CSDiagnostics`, upgraded `CSFeatures` registry diagnostics rendered live in `pages/about.html`, fixed broken `progress.html` relative links in `js/auth.js`, and ensured every feature is reachable from the Command Palette (`Ctrl+K`).
- **Unified Daily Review Queue (`index.html`)**: Combines due Leitner flashcards, active Mistake Vault items, weak-unit picks, and Daily 5 links into a 20-minute guided runner.
- **Weak-Topic Auto-Drill & Practical Lab Logbook (`js/subject.js`)**: Launches targeted 10-question quizzes on units scoring below `60%`, plus persistent `cs_logbook_v1` lab logbook forms with A4 print sheets and CSV export across all 5 lab courses (`26MEC02`, `26PYC02`, `26CSC02`, `26ECC41`, `26EGC02`).
- **Weekly Study Report Card (`pages/progress.html`)**: 7-day SVG bar & accuracy charts with accessible data table, plain-text copy, and PNG export (`1080×1350`) styled strictly in the Warm Paper + Ink-Teal + Ochre palette.

## What Is Included (v3.5.1 — Warm Paper + Ink-Teal + Ochre Palette + Multi-Platform Apps)
- **Warm Paper & Ink-Teal Taste-Skill Identity**: Warm paper (`#faf7f2`) & oat surface (`#f1ece3`) paired with deep charcoal ink (`#1c2b30`), Ink-Teal primary controls (`#1f5f5b`), Warm Ochre highlight/progress/focus accents (`#b7791f` / `#8a5a12`), Obsidian Ink-Teal Dark Mode (`#12191c` / `#5cc2b5`), and AAA High-Contrast Mode (`#004c54`).
- **OS-Aware Download Center (`pages/downloads.html`)**: Automatically detects the visitor's OS (Windows `.exe`/`.msi`, macOS Universal `.dmg`, Linux `.AppImage`/`.deb`/`.rpm`, Android `.apk`/`.aab`, iOS/PWA, or Portable Offline ZIP) and surfaces recommended installers across top navigation, mobile drawer, Home banner, and footer.

## Architecture & Single Source of Truth
- **Canonical Data (`data/`), Styles (`css/`), and ES Modules (`js/`)**: `data/*.json`, `css/styles.css`, and `js/**/*.js` are the single source of truth.
- **Browser Bundles (`build/js/`)**: `npm run build:web` compiles focused ES modules under `js/` into gitignored IIFE bundles under `build/js/` so every page works cleanly over both HTTP(S) and double-clicked `file://`.
- **Platform Targets (`packages/` + `apps/`)**: `packages/platform-bridge/` provides the `window.CSPlatform` native bridge across Web (`localStorage` + IndexedDB), Capacitor (Android/iOS), and Tauri (Windows/macOS/Linux). Running `npm run build` (`scripts/build-platforms.py --target all`) prepares `packages/web-core/` and `apps/{web,mobile,desktop}/` from canonical root sources.

## Multi-Platform Build Commands
- **Compile Client ES Modules (`build/js/`), Sync Bundles & Assemble Platforms:**
  ```bash
  npm ci
  npm run build:web
  python3 scripts/sync-bundle.py
  npm run build
  python3 scripts/generate_store_assets.py
  ```
- **Web / Vercel:** Deploys via `vercel.json` (`buildCommand: "npm run build:web"`).
- **Android APK & Google Play AAB (`apps/mobile/android/`):** Set `CS_KEYSTORE_PATH`, `CS_KEYSTORE_PASSWORD`, `CS_KEY_ALIAS`, `CS_KEY_PASSWORD` env vars and run `cd apps/mobile && npm ci && npm run build:android:aab` (or `npm run build:android:apk`).
- **iOS Universal IPA / TestFlight (`apps/mobile/ios/`):** On macOS + Xcode: `cd apps/mobile && npm ci && npm run build:ios:ipa`.
- **Desktop Installers (`apps/desktop/` — Windows, macOS, Linux):**
  - Windows (`NSIS .exe` & `.msi`, x64/ARM64): `cd apps/desktop && npm ci && npm run build:win`
  - macOS Universal `.dmg` (Apple Silicon + Intel): `cd apps/desktop && npm ci && npm run build:mac`
  - Linux `.AppImage`, `.deb`, `.rpm`: `cd apps/desktop && npm ci && npm run build:linux`

## What Is Included (v3.2.0 — 10 High-Impact Interactive Study Features)
- **Exam-Eve "Panic Mode" Sprint (`pages/cram.html`)**: Time-budgeted (`30m` / `60m` / `3h`) swipeable cram feed prioritizing weakest units from `cs_progress_v1`, formulas, Quick Glance recall points, and Question Bank items with a live countdown timer.
- **Course Interactive Workbenches (`js/simulators.js`)**:
  - **Numerical Methods Stepper (`26MTC01`)**: Safe CSP-compliant Bisection, Regula-Falsi, Newton-Raphson, Trapezoidal, and Simpson's 1/3 & 3/8 step-by-step solver + inline SVG plots.
  - **C Memory & Dry-Run Visualizer (`26CSC01`, `26CSC02`)**: Step-through call-stack, pointer address, and console tracer for 6 R26 C programs.
  - **Quantum Gate & Qubit Simulator (`26PYC01`)**: 1/2-qubit `H/X/Y/Z/CNOT` circuit sandbox with Dirac ket state, measurement probability bars, and SVG Bloch sphere.
  - **Electronics & Sensor Explorer (`26ECC40`, `26ECC41`)**: Interactive rectifier waveforms (`V_dc`, `V_rms`, `γ`, `PIV`, `η`) and NTC Thermistor, Strain Gauge, LVDT, and Photodiode transfer curves.
- **Smart Mistake Vault, R26 Grade Target & 75% Attendance Safe-Zone (`pages/progress.html`)**: Auto-captured missed MCQs with `"Formula"` / `"Concept"` / `"Silly Mistake"` tags, `1d/3d/7d` spaced re-testing with 2-in-a-row auto-graduation, Theory/Practical SEE grade targets, and safe-bunk / 65% condonation calculators.
- **Shareable PNG Study Cards, Audio Revision & Daily 5 (`index.html`, `js/study-tools.js`)**: Pure HTML5 Canvas `1080×1350` Taste-Skill study/score card generator with Web Share API fallback, hands-free Web Speech audio bar across Quick Glance, Units, and Lab Viva drills, and a date-seeded cross-subject **Daily 5** challenge with WhatsApp emoji grid export.

## What Is Included (v3.1.0 — Mobile-First Reading & PWA Perfection)
- **Thumb-First Mobile Navigation & Zero-Overflow Layout**:
  - Automatic sticky 5-destination Mobile Bottom Tab Bar (`<= 720px`) with `env(safe-area-inset-*)` support, compact `56px` header (`Search`, `Aa`, `Menu` + enriched mobile drawer), and single-row horizontal scroll-snap `.tabs` / `.unit-toc` rails.
  - Zero horizontal overflow down to `320px`, `>= 16px` mobile inputs preventing iOS Safari auto-zoom, and `.span-2-desktop` responsive filter bar on `pages/materials.html`.
- **Mobile-Native PDF & Slide Reader (`js/mobile-reader.js` + vendored `assets/vendor/pdfjs/`)**:
  - Full-screen `100dvh` canvas PDF reader with Fit-Width scaling, `- / Fit / +` zoom, Prev/Next page navigation, dark-mode **Night Reader** (`invert(0.92) hue-rotate(180deg)`), inline Mark Read toggle, and native fallback button — 100% offline with zero external CDNs.
  - Top reading progress bar, **Focus Reading Mode** toggle, debounced **Auto-Resume** (`cs_resume_reading_v1`), **Swipeable Leitner Flashcards**, mobile **Exam Simulation Sticky Action Bar + Palette Bottom Sheet**, crisp PNG PWA icons (`assets/icon-192.png`, `assets/icon-512.png`, `assets/icon-maskable-512.png`, `assets/apple-touch-icon.png`), polite Install prompt, and per-course **Save Offline** packs.

## What Is Included (v3.0.0 — Unit-Wise Materials Audit, Student Accounts & Cloud Sync)
- **Audited 183-File Study Materials Archive**: Every Drive PDF, PPTX, lab manual, solution set, and scanned sheet verified against R26 unit syllabi, relocated into exact course folders (`materials/<CODE>/`), embedded directly inside `#unit-1`..`#unit-5` drawers on course pages, sorted in canonical R26 order, and tracked with persistent Read/Unread progress (`schemaVersion: 3`).
- **Optional Full-Stack Student Accounts & Cloud Autosave (Supabase + Vercel)**:
  - Opt-in Email/Password signup, verification email, password reset, and signed-in profile controls at `pages/account.html`.
  - Conflict-free timestamped + revision-safe progress sync (`api/progress/sync.js`, `js/cloud-sync.js`) with offline mutation queue, `keepalive` beacon on close, and zero-error offline guest mode (`file://` or unconfigured env).
  - Strict Supabase Row-Level Security (`supabase/migrations/001_student_accounts_and_progress.sql`), CSP/HSTS/OWASP security headers (`vercel.json`), GDPR-style JSON data export (`api/account/export.js`), and server-verified permanent account deletion (`api/account/delete.js`).

## Vercel + Supabase Deployment (3-Step Setup)
1. Create a Supabase project and execute `supabase/migrations/001_student_accounts_and_progress.sql` and `supabase/migrations/002_rate_limits.sql` in the Supabase SQL Editor.
2. In your Vercel project **Settings -> Environment Variables**, add:
   - `SUPABASE_URL` (your Supabase Project URL, e.g. `https://<ref>.supabase.co`)
   - `SUPABASE_ANON_KEY` (your Supabase public anon key)
   - `SUPABASE_SERVICE_ROLE_KEY` (server-only secret, used by `/api/account/delete` and durable `/api/progress/sync` rate limits — never exposed client-side; when omitted, `/api/progress/sync` falls back to per-instance in-memory rate limiting)
3. Deploy (or push to `main`). All static pages, 183 materials, 14 PYQs, and `/api/*` serverless routes go live immediately. Without these environment variables, the portal automatically runs in **100% Offline Local Mode**.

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

## Environment Variables

All environment variables are optional for offline usage. Copy `.env.example` to `.env` (gitignored) when configuring cloud sync, custom browser test paths, or signed Android builds.

| Variable | Scope | Required | Purpose |
| :--- | :--- | :--- | :--- |
| `SUPABASE_URL` | Server & `/api/config` | For cloud sync | Supabase project base URL (`https://<ref>.supabase.co`). If unset, `/api/config` returns `{ "cloudEnabled": false }`. |
| `SUPABASE_ANON_KEY` | Server & `/api/config` | For cloud sync | Public Supabase anon key used by `js/auth.js` and user-scoped REST calls. |
| `SUPABASE_SERVICE_ROLE_KEY` | Server only (`api/account/delete.js`, `api/_lib/supabase.js`) | For `/api/account/delete` & durable rate limits | Elevated admin key used strictly inside serverless functions. Never exposed to HTML, JS, or `/api/config`. When omitted, sync rate limiting falls back to per-instance memory buckets. |
| `CHROME_BIN` | Test scripts (`tests/*.mjs`) | Optional | Explicit Chrome/Chromium executable path for headless browser smoke tests. |
| `CHROME_PATH` | Test scripts (`tests/*.mjs`) | Optional | Fallback Chrome/Chromium executable path checked after `CHROME_BIN`. |
| `DEBUG` | Test scripts (`tests/*.mjs`) | Optional | Set `DEBUG=1` to print verbose CDP page telemetry and temp-profile cleanup diagnostics. |
| `CS_KEYSTORE_PATH` | Android Gradle (`apps/mobile/android/app/build.gradle`) | Signed Play releases | Filesystem path to the Android `.keystore` upload key. |
| `CS_KEYSTORE_PASSWORD` | Android Gradle | Signed Play releases | Password for the keystore specified in `CS_KEYSTORE_PATH`. |
| `CS_KEY_ALIAS` | Android Gradle | Signed Play releases | Signing key alias inside the Android keystore. |
| `CS_KEY_PASSWORD` | Android Gradle | Signed Play releases | Password for `CS_KEY_ALIAS`. |

## Automated Test Suite & CI
Require Node.js `22.x` (see `.nvmrc`) and Python `3.12+` with `pip install -r requirements-dev.txt`.

```bash
npm run lint
npm run format:check
npm run typecheck
npm test
npm run test:all
```

## Troubleshooting

### 1. Double-clicking `index.html` (`file://` mode) shows missing data or blank widgets
- Ensure you have run `python3 scripts/sync-bundle.py` (to regenerate `data/bundle.js`) and `npm run build:web` (to regenerate `build/js/*.js`).
- Standard ES `<script type="module">` tags fail over `file://` due to browser CORS restrictions; `scripts/build-web.mjs` bundles `js/` entrypoints into classic IIFE scripts in `build/js/` specifically for zero-server offline compatibility.

### 2. Cloud sync shows "Local Only" or cloud login is unavailable
- Over `file://`, cloud sync is intentionally disabled (`{ cloudEnabled: false }`) so local study progress works with zero network errors.
- Over HTTP(S) / Vercel, verify `SUPABASE_URL` and `SUPABASE_ANON_KEY` are set in Vercel Environment Variables (and `/api/config` returns `"cloudEnabled": true`).
- For permanent account deletion (`/api/account/delete`), `SUPABASE_SERVICE_ROLE_KEY` must also be configured server-side.
- If a `409` revision conflict occurs across devices, use the **Review sync changes** dialog (`Local` / `Cloud` / `Keep Both`) to resolve diverging notes or profiles.

### 3. Stale UI or JS changes do not appear in the browser (Service Worker cache)
- `sw.js` caches app shell scripts and CSS under a versioned `CACHE_NAME`. During local development, open **DevTools -> Application -> Service Workers -> Bypass for network** (or **Clear site data**) and hard-reload.
- When cutting a release, bump `CACHE_NAME` in `sw.js` alongside `package.json`.

### 4. Required Build Order After Edits
1. After editing any file under `data/`: run `python3 scripts/sync-bundle.py` to refresh `data/bundle.js` and `data/search-index.json`.
2. After editing any source script under `js/` or `packages/platform-bridge/`: run `npm run build:web` to rebuild `build/js/*.js`.
3. Before packaging mobile/desktop installers or checking platform drift: run `npm run build` (`npm run build:web && python3 scripts/build-platforms.py --target all`).

