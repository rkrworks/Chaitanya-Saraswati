# Changelog

## [3.7.0] - 2026-12-04
### Changed & Refactored
- **Single Source of Truth & Deduplication**: Eliminated `gemini-neon-export/`, `gemini-neon-export.zip`, duplicate `packages/shared-data/`, duplicate `packages/web-core/{js,css}` source copies, and duplicate Android launcher assets so canonical root directories (`data/`, `js/`, `css/`) own all sources while platform targets (`packages/web-core/`, `apps/*/`) are assembled cleanly at build time and gitignored.
- **Modular ES Modules (`js/`)**: Refactored the 7 largest client monoliths (`common.js`, `simulators.js`, `study-tools.js`, `cloud-sync.js`, `home.js`, `pages.js`, `subject.js`) into focused ES modules (`js/core/`, `js/logic/`, `js/storage/`, `js/render/`, `js/ui/`, `js/features/`) all under 500 lines, bundled into `build/js/*.js` via `esbuild` (`scripts/build-web.mjs`) so HTTP lazy loading and offline `file://` mode both work without code duplication.
- **Type Safety (`tsconfig.json`, `js/types.d.ts`)**: Added strict JSDoc annotations and DOM narrowing across client, serverless API, and platform-bridge modules so `npm run typecheck` (`tsc --project tsconfig.json`) passes with zero errors.

### Added
- **Vitest Unit & Dataset Suite (`vitest.config.mjs`, `tests/unit/`)**: Added 41 behavioural tests covering streak progression, Leitner flashcard scheduling, Mistake Vault spaced repetition, CSP math parsing, search fuzzy scoring, XSS escaping, analytics/SGPA/attendance math, weak-unit auto-drill & quiz scoring, sync merge/conflict choices, API request validation/account deletion, and R26 dataset invariants.
- **ESLint, Prettier & Commitlint**: Added `eslint.config.mjs` (`npm run lint`), `.prettierrc` (`npm run format:check`), and `commitlint.config.cjs` enforcing clean ES2022 rules, code formatting, and Conventional Commits without rule suppressions.
- **Documentation & Environment Hygiene (`.env.example`, `README.md`, `CONTRIBUTING.md`)**: Documented all server, test-runner, and Android keystore environment variables, added troubleshooting guides (`file://`, cloud sync, Service Worker cache, build order), and added a contributor guide.
- **Lockfiles, Node Pin & Dependabot**: Committed deterministic `package-lock.json` lockfiles across root and workspace subpackages, pinned Node `22` via `.nvmrc` and `engines`, and added `.github/dependabot.yml`.
- **CI/CD & Playwright Chromium Integration (`.github/workflows/ci.yml`, `build-mobile.yml`, `build-desktop.yml`, `tests/find_browser.mjs`)**: Ordered CI through lint, typecheck, full Python/Vitest/Playwright suite (`320px`/`390px`/`768px`/`1440px` + `file://`), build, `npm audit`/`pip-audit`, and canonical drift checks; gated release workflows via `needs: ci`.

### Security
- **Shared API Request Schema Validation (`api/_lib/validate.js`)**: Enforced allowlist request body and query parameter validation rejecting unknown fields across `api/progress/sync.js`, `api/account/{delete,profile,export}.js`, and `api/config.js`, alongside tightened CSP and security header assertions in `tests/check_security.py`.

## [3.6.0] - 2026-12-04
### Fixed
- **Cloud Sync Lost-Update Race (`api/progress/sync.js`, `js/cloud-sync.js`, `tests/test_sync_race.mjs`)**: Added conditional `revision=eq.<expected>` `PATCH` checks, bounded 3-attempt insert (`23505`) and conflict (`409`) retry, and client-side deterministic merge-and-retry on HTTP 409.
- **Durable Sync Rate Limiting (`supabase/migrations/002_rate_limits.sql`, `api/_lib/supabase.js`)**: Added PostgreSQL `sync_rate_limits` table with strict `FORCE ROW LEVEL SECURITY` and `consume_rate_limit` RPC backed by `SUPABASE_SERVICE_ROLE_KEY`, with automatic warm-instance in-memory fallback when unconfigured.
- **Zero Silent Failures & Error Diagnostics (`js/common.js`, `js/feature-registry.js`, `tests/check_js.mjs`)**: Replaced all empty `catch` blocks and empty `.catch()` handlers across `js/` and `packages/`, added `CS.reportError` + `window.CSDiagnostics` ring buffer + `CS.showStorageWarning` toasts, upgraded `CSFeatures.failures()`, and enforced zero-empty-catch checks in `tests/check_js.mjs`.
- **Broken Auth Redirect & Asset Sync (`js/auth.js`, `scripts/build-platforms.py`, `.github/workflows/ci.yml`)**: Fixed bare `progress.html` href in `js/auth.js` using `CS.getRootPrefix()`, synchronized `packages/web-core/` and `js/platform-bridge.js`, added `requirements-dev.txt`, and wired drift checks, visibility checks, and full-page crawls into CI.
- **Palette Consistency (`js/study-tools.js`, `js/common.js`, `packages/platform-bridge/adapters/capacitor.js`)**: Removed leftover rose/magenta Canvas card and `<meta name="theme-color">` hex values in favor of Warm Paper + Ink-Teal + Ochre tokens.

### Added
- **NEW-1: Unified Daily Review Queue (`index.html`, `js/home.js`)**: `"Today's Review"` card combining Mistake Vault items, due Leitner flashcards, weak units, and Daily 5 shortcuts into an interactive 20-minute review runner with timer and persistent `cs_review_queue_v1` session state.
- **NEW-2: Weak-Topic Auto-Drill (`js/subject.js`)**: Detects units scoring below `60%` after MCQ Quizzes and Revision Tests and launches a targeted 10-question drill via `"Drill your weakest 3 units"` (and `#autodrill` Command Palette jump).
- **NEW-3: Practical Lab Logbook with Export (`pages/26{MEC02,PYC02,CSC02,ECC41,EGC02}.html`, `js/subject.js`, `css/styles.css`)**: Added `Logbook` tab saving per-experiment dates, observations, results, and conclusions in `cs_logbook_v1`, with student name/roll A4 print sheets and CSV export.
- **NEW-4: Weekly Study Report Card (`pages/progress.html`, `js/pages.js`, `js/study-tools.js`)**: `"This week"` summary displaying an inline SVG course-minutes bar chart, 7-day accuracy line chart, streak summary, accessible table, plain-text clipboard copy, and `1080×1350` PNG export.
- **NEW-5: Sync Conflict Review Panel (`js/cloud-sync.js`, `tests/test_conflict_ui.mjs`)**: Accessible `#csConflictModal` letting signed-in students compare and resolve device vs. cloud divergences (`Keep this device`, `Keep cloud`, `Keep both`).
- **Verification Gates (`tests/feature-inventory.json`, `tests/check_feature_visibility.mjs`, `tests/crawl_all_pages.mjs`)**: Added inventory-driven responsive visibility + Command Palette reachability test (`390px` & `1440px`) and full multi-theme online/offline Service Worker page crawler.

## [3.5.1] - 2026-12-04
### Changed
- **Visual refresh: warm paper + ink-teal + ochre palette** (`css/styles.css`, `CHANGELOG.md`, `README.md`):
  - Restyled Light mode to Warm Paper (`#faf7f2` / `#f1ece3` / `#ffffff`) with deep ink (`#1c2b30`), Ink-Teal primary action tokens (`#1f5f5b` / `#174a47`), and Warm Ochre highlight/progress/streak accent tokens (`#b7791f` / `#8a5a12`); restyled Dark mode to Obsidian Ink-Teal (`#12191c` / `#1a2428` / `#5cc2b5` / `#e0a94a`); and kept High-Contrast pure `#ffffff` / `#000000` with `#004c54`.
  - Removed all magenta/rose tints, gradient washes, and card box-shadows, keeping clean flat hairline elevation and hierarchical border radii.

## [3.5.0] - 2026-12-04
### Changed
- **Aesthetic Editorial Magenta & White UI Polish (`css/styles.css`, `assets/favicon.svg`, `manifest.webmanifest`, `sw.js`)**:
  - Replaced the yellow accent family with an editorial **White & Rose-Magenta** system (`#FFFFFF` / `#FDF9FB` / `#C81668` primary CTAs with `#FFFFFF` ink / `#9E1152` WCAG AA+ links, obsidian velvet `#120E10` + luminous rose `#FF69A8` Dark Mode, `#8A0045` AAA High-Contrast Mode, zero violet/lavender).
  - Added refined visual hierarchy: `3px` magenta header hairline rule, subtle corner radial glow behind `.hero`, top-accented `.stat-panel`, subtle elevation + soft magenta hover shadows on cards/buttons, updated Canvas/SVG visuals, regenerated PWA/Desktop/Mobile icons (`scripts/generate_store_assets.py`), and bumped `sw.js` to `cs-r26-v3.5.0`.

## [3.4.0] - 2026-12-04
### Added & Redesigned
- **Editorial Yellow & White Primary UI Redesign (`css/styles.css`, `assets/favicon.svg`, `manifest.webmanifest`)**:
  - Rebuilt the Taste-Skill visual system around crisp Editorial White (`#FFFFFF`) & Warm Paper (`#FAF9F5`) surfaces with deep charcoal ink (`#16140F`), rich academic yellow primary buttons (`#F4B400` hover `#DDA200` paired with `#16140F` dark text), WCAG AA+ amber-ochre text links (`#8F5B00` on white, `>= 5.5:1`), zero violet/lavender anywhere, warm Obsidian + Luminous Gold Dark Mode (`#12110E` / `#F8C938`), and WCAG AAA (`>= 7:1`) High-Contrast Mode.
  - Updated SVG favicons, Canvas study cards (`js/study-tools.js`), interactive SVG curve plots (`js/simulators.js`), Android styles (`apps/mobile/`), Capacitor status bar sync (`packages/platform-bridge/`), and regenerated all PNG/ICO/ICNS/Splash store assets (`scripts/generate_store_assets.py`).
- **Dedicated PC & Mobile App Download Hub (`pages/downloads.html`, `js/downloads.js`, `index.html`)**:
  - Added auto OS-detecting download center featuring cards for **Windows** (`.exe`, `.msi`), **macOS** Universal (`.dmg`), **Linux** (`.AppImage`, `.deb`, `.rpm`), **Android** (`.apk`, Play Store `.aab`), **iOS / Safari Offline PWA**, and **Portable Offline ZIP** with on-demand & production GitHub Releases API lookup (`vercel.json` CSP updated for `https://api.github.com`).
  - Wired `"Download Apps"` links into top navigation, mobile drawers, footers, Home hero & OS-aware download strip (`js/home.js`), `sitemap.xml`, and `sw.js` (`cs-r26-v3.4.0`).

## [3.3.0] - 2026-12-04
### Added
- **Multi-Platform Monorepo Architecture**: Organized canonical data into `packages/shared-data/`, cross-platform native adapters into `packages/platform-bridge/`, and core UI + `CSFeatures` plugin registry (`packages/web-core/js/feature-registry.js`) alongside dedicated targets `apps/web/`, `apps/mobile/` (Android & iOS), and `apps/desktop/` (Windows, macOS, Linux).
- **Native Runtime Bridge (`window.CSPlatform`)**: Added Web (`localStorage` + IndexedDB mirror), Capacitor 6 (`@capacitor/preferences`, SQLite mirror, native `FileOpener`/QuickLook for `.dwg`/Office/PDF, `@capacitor/app` backButton, StatusBar sync, Haptics, Local Notifications), and Tauri v2 (`src-tauri` AppData JSON + rolling `.bak` backups, `tauri-plugin-opener`, live System Tray Pomodoro timer, OS menu bar, native notifications).
- **Store & OS Packaging, Legal & Assets**: Added Android Gradle/Manifest (`in.cbit.chaitanyasaraswati`, SDK 35, edge-to-edge, ProGuard, env-var signing), iOS `Info.plist`, `PrivacyInfo.xcprivacy`, `ExportOptions.plist`, Tauri Rust workspace + `windows/`/`macos/`/`linux/` configs, `scripts/generate_store_assets.py` (PNG/ICO/ICNS/Splash), `store-assets/*listing.md`, `legal/privacy-policy.html`, `legal/terms-of-use.html`, `.github/workflows/build-mobile.yml`, `.github/workflows/build-desktop.yml`, and `tests/test_platform_bridge.mjs`.

## [3.2.0] - 2026-12-04
### Added
- **Exam-Eve "Panic Mode" Sprint (`pages/cram.html`, `js/cram.js`)**: Timed 30m/60m/3h swipeable cram feed ranked dynamically by weakest R26 units, formulas, Quick Glance recall points, and Question Bank hints.
- **Interactive STEM Simulators (`js/simulators.js`)**: Added CSP-safe Numerical Methods Stepper (`26MTC01`: Bisection, Regula-Falsi, Newton-Raphson, Trapezoidal, Simpson's 1/3 & 3/8), C Memory & Call-Stack Visualizer (`26CSC01`/`26CSC02`: 6 R26 traces), Quantum Gate & Qubit Bloch Simulator (`26PYC01`), and Rectifier/Sensor Curve Explorer (`26ECC40`/`26ECC41`).
- **Smart Mistake Vault & CBIT R26 Grade/Attendance Calculators (`js/common.js`, `js/pages.js`, `pages/progress.html`)**: Automatic missed-question capture with `"Formula"`/`"Concept"`/`"Silly Mistake"` tags, `1d/3d/7d` re-tests that auto-graduate after 2 consecutive passes, CIE+SEE grade target table, and 75%/65% attendance calculator.
- **Shareable Canvas Cards, Speech Audio & Daily 5 (`js/study-tools.js`, `js/home.js`, `sw.js`, `sitemap.xml`)**: Added 1080x1350 Canvas PNG study/score cards, Web Speech hands-free readout bars on Quick Glance/Units/Viva drills, date-seeded cross-subject Daily 5 with WhatsApp copy format, and bumped `sw.js` (`cs-r26-v3.2.0`) to Network-First for `.json`/`.html`/`.js`/`.css`.

## [3.1.0] - 2026-12-04
### Added
- **Mobile Layout, Overflow & iOS Zoom Fixes (`css/styles.css`, `pages/materials.html`)**: Added `.span-2-desktop` responsive filter grid class, enforced `max(16px, 1rem)` input/select/textarea font sizes below 768px to stop iOS auto-zoom, added `overflow-wrap: anywhere`, smooth horizontal container scroll hints, `100dvh` modals/drawers, and full `env(safe-area-inset-*)` support.
- **Thumb-First Mobile Navigation & Scroll Rails (`js/common.js`, `js/subject.js`)**: Injected sticky 5-tab `.mobile-bottom-nav` (`Home`, `Materials`, `Glance`, `Progress`, `Account`), compacted header on `<= 720px` (short brand title `< 380px`, tools in `#mobileDrawer`), converted `.tabs` and `.unit-toc` into single-row scroll-snap rails, and elevated `.toast-container` / `.back-to-top` cleanly above the bottom bar.
- **Mobile-Native PDF Reader & Reading Comfort (`js/mobile-reader.js`, `assets/vendor/pdfjs/`)**: Vendored offline `pdf.min.mjs` + `pdf.worker.min.mjs`, built `100dvh` full-screen canvas reader with Fit/Zoom/Paging, Night Reader invert toggle, hardware Back button closing, top scroll progress indicator, Focus Reading Mode, and debounced Auto-Resume (`cs_resume_reading_v1`).
- **Quiz, Flashcard & PWA Offline Packs (`js/study-tools.js`, `js/subject.js`, `js/pages.js`, `sw.js`, `manifest.webmanifest`)**: Added touch swipe gestures on Leitner flashcards (`60px` threshold), Exam Simulation sticky bar + slide-up Question Palette bottom sheet, `inputmode="decimal"` on lab observation cells, Pillow-generated PNG PWA icons (`192`, `512`, maskable `512`, `180` apple-touch), polite install banners, per-course `cs-offline-materials-v1` offline saving + storage manager, and `tests/test_mobile.mjs` across `320px`–`430px` in CI.

## [3.0.0] - 2026-12-04
### Added
- **Unit-Wise Materials Audit & Reclassification (`scripts/classify_scans.py`)**: Audited all 183 study materials against R26 Semester-1 syllabi, relocated 9 misclassified files out of `materials/26MTC01/` into `26ECC40`, `26CSC01`, `26CSC02`, `26PYC01`, and `26PYC02`, fixed unit/title metadata (`sensor_interfacing.pptx` -> `Unit V`, `BES_Unit_-_2.pdf`, `22ECC36_2`/`3`, `Reading_task_I-V_material.pdf`, `CBIT_CT1_Units_I_II_Study_Guide_2.pdf`, `BE-B.Tech-I-Sem-Main-R26-December-2026.pdf`), and visually inspected & categorized all 16 generic scan PDFs and WhatsApp images.
- **Unit-Card Embedded Materials & Read Tracking**: Added `readMaterials` (`schemaVersion: 3`), `CS.toggleMaterialRead`, and `CS.isMaterialRead` in `js/common.js`; embedded expandable `Unit Study Materials & Notes` drawers inside `#unit-1`..`#unit-5` cards in `js/subject.js` (including LabVIEW cross-surfacing in `26ECC40` Unit V and canonical R26 resource sorting); added Read/Unread filter and subject coverage bar in `pages/materials.html`.
- **Full-Stack Student Accounts & Cloud Autosave (Supabase + Vercel)**: Added idempotent PostgreSQL + strict `FORCE ROW LEVEL SECURITY` schema (`supabase/migrations/001_student_accounts_and_progress.sql`), Node ESM serverless functions (`api/config.js`, `api/progress/sync.js`, `api/account/profile.js`, `api/account/export.js`, `api/account/delete.js`), conflict-free deterministic progress merger (`api/_lib/merge.js`), offline-resilient autosave engine & Header sync pill (`js/cloud-sync.js`), and Student Account UI (`pages/account.html`, `js/auth.js`).
- **Security Hardening & Tests**: Added `vercel.json` CSP/HSTS/OWASP security headers, `.env.example`, `.gitignore` secret guards, `sw.js` (`cs-r26-v3.0.0`) bypassing `/api/*` and `*.supabase.co`, `tests/check_security.py`, `tests/test_sync_merge.mjs`, and `api/**/*.js` lint coverage in `tests/check_js.mjs` + `.github/workflows/ci.yml`.

## [2.0.0] - 2026-12-03
### Added
- **Study Tools & Active Learning (1–10)**: Leitner Spaced-Repetition Flashcard Deck, Formula Sheet Filter & Copy (`26MTC01`/`26PYC01`/`26ECC40`), Header Pomodoro Study Timer, Unit Personal Notes Pad, Bookmark & Star System, Lab Viva Flash-Drill Mode, C Code Syntax Highlighter (`26CSC01`/`26CSC02`), AutoCAD Command Cheat-Sheet (`26MEC02`), 4-Band Resistor & Zener Regulator Calculator (`26ECC40`/`26ECC41`), and Reading Passage WPM Timer (`26EGC01`).
- **Quizzes & Analytics (11–20)**: Question & Option Shuffling, Custom Multi-Unit Quiz Builder, Wrong-Answer-Only Retake, Confidence-Based Marking (Sure/Guess), 35-Unit Accuracy Heatmap, Study Streak & Daily Goal Tracker, CBIT R26 SGPA Predictor (20.5 credits), Strict Exam Simulation Mode with Question Palette, MCQ Flagging, and Course Readiness Score.
- **PYQ Tools (21–30)**: PYQ Unit-Coverage Frequency Analyzer, Side-by-Side Split PDF Viewer, Solved/Attempted Status & Filter, Printable Official CBIT Sample Paper Generator, Local PYQ Metadata Helper, Regulation Diff Viewer (R20/R22 vs R26), PYQ Global Search Indexing, 3-Hour SEE Mock Timer, Batch Offline Manifest, and PR Contribution Guide.
- **Navigation & Search (31–40)**: Global Command Palette (`Ctrl+K`), Fuzzy Search with 1-char typo tolerance, XSS-safe Search Highlighting, Breadcrumb Navigation, Next/Prev Course Footer Pager, Sticky Unit Table of Contents, Deep-Linkable `#unit-N` / `#qb-*` URLs, Recently Viewed History, Branch Syllabus Comparison Matrix, and Keyboard Shortcuts Modal (`?`).
- **Accessibility & Design (41–50)**: Reader Text Scaling (`A-`..`A++`), Dyslexia-Friendly Spacing Mode, WCAG AAA High-Contrast Theme, Full Keyboard Quiz Controls (`1`–`4`, `J`/`K`, `Ctrl+Enter`), ARIA Live Region Announcer, Explicit Reduce Motion Toggle, Accessible Table Captions & Scopes, Secondary Skip Links, Color-Blind Safe SVG Feedback Icons, and Print-Optimized A4 CSS.
- **Offline-First & PWA (51–60)**: `manifest.webmanifest`, Stale-While-Revalidate Service Worker (`sw.js`), Offline Status Pill, Progress JSON Import (Merge/Replace), Cross-Tab `storage` Sync, `QuotaExceededError` & 14-Day Backup Guard, 35-Bit Sync Code (`CS1-XXXXXXX`), Zero-CDN Gate, Schema v2 Forward Migration, and `--check` / `--minify` flags in `scripts/sync-bundle.py`.
- **Authoring Studio & Planning (61–70)**: Local Content Authoring Studio (`pages/studio.html`), Branch Scheme Validator, Interactive Source-Gap Tracker in `pages/about.html`, Bulk CSV-to-MCQ JSON Converter, Duplicate Question Detector (>85% Jaccard overlap), Lab Observation Sheet CSV Exporter, CO–PO Attainment Self-Tracker, Custom Exam Countdown Widget, 7/14-Day Revision Planner, and JSON Schemas in `data/schemas/*.schema.json`.
- **UX & SEO/Performance (71–90)**: Deep-Link Tab Focus Management, Bottom-Right Toast Notifications, 44x44 Back-to-Top Button, Step-by-Step Worked Examples, Lab Experiment Checkboxes with Min Threshold Bar, Empty-State Recovery Cards, System Theme Auto-Detection, Compact Card Density Toggle, Course Quick-Switcher, Local Student Print Header, HTTP Per-Course Lazy JSON Loading, Precomputed `data/search-index.json`, CLS = 0 Reservations, Canonical/OG/Twitter Meta Tags, `sitemap.xml` & `robots.txt`, JSON-LD Structured Data, `scripts/build-dist.py`, SVG Optimization Gate, Passive Scroll Listeners, and Styled `404.html`.
- **Automated Testing & CI (91–100)**: `tests/check_links.py`, `tests/check_mcq.py`, `tests/check_syllabus.py`, `tests/check_taste.py`, `tests/check_contrast.py`, `tests/check_js.mjs`, `tests/test_dom.mjs` (headless Chromium across 320px/390px/768px/1440px + `file://`), `tests/check_bundle.py`, `tests/check_schemas_and_seo.py`, and `.github/workflows/ci.yml`.

## [1.0.0] - 2026-12-03
### Added
- Initial release of **Chaitanya Saraswati** — CBIT BE/B.Tech Semester-1 R26 Study Portal.
- Complete Taste Skill 2.5 design system (`cool-white-slate` light mode + obsidian slate dark mode, WCAG AA contrast, responsive mobile-first layout).
- All 10 R26 Semester-1 courses (`26MTC01`, `26PYC01`, `26CSC01`, `26EGC01`, `26ECC40`, `26PYC02`, `26EGC02`, `26CSC02`, `26MEC02`, `26ECC41`) totaling 20.5 credits and 27 clock hours/week.
- 400 verified MCQs, 225 timed revision test questions, 95 question bank items, and printable Quick Glance sheets.
- 14 indexed official CBIT R20/R22 PYQ PDFs + 5 clearly labeled R26 sample papers.
- Local progress tracking (`localStorage`) with export/reset support.
- Full syllabus source audit (`docs/analysis_report.md`) and 100-feature Antigravity roadmap prompt (`features-antigravity-prompt.md`).
