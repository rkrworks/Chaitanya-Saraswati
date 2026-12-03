# Gemini Antigravity Master Upgrade Prompt — 100 New Features for "Chaitanya Saraswati"

Paste this entire prompt into **Gemini Antigravity** inside the `chaitanya-saraswati/` repository root.

---

## SYSTEM & DESIGN CONSTRAINTS (MANDATORY — READ BEFORE EDITING)

1. **Taste Skill First**: Before modifying any HTML, CSS, or UI component, locate and read the locally installed `taste-skill` (`~/.gemini/antigravity/skills`, `~/.gemini/skills`, or `.agents/skills`). Follow its exact design system: `cool-white-slate` light mode (`#f7f9fa` / `#ecf0f2` / `#1f3038` / `#0d7480`) and obsidian slate dark mode (`#111518` / `#171d21` / `#eef2f4` / `#2aa6b5`), **zero violet or lavender anywhere**, 1px hairlines, `<= 2` boxes deep, sentence-case typography (`>= 16px` body), 44px minimum touch targets, `translateY(-2px)` card hover lift, and `prefers-reduced-motion` support.
2. **Offline-First, No Backend**: Keep the entire portal 100% static HTML, CSS, and vanilla JavaScript (no backend, no database, no login) unless a feature explicitly specifies an optional client-side export/sync hook. Double-clicking `index.html` over `file://` must continue to work with zero CORS errors via `data/bundle.js` (always run `python3 scripts/sync-bundle.py` after modifying `/data/*.json`).
3. **Preserve Existing Structure, Data & URLs**:
   - Project layout: `index.html`, `css/styles.css`, `js/{common,home,subject,pages}.js`, `pages/{26MTC01..26ECC41,quick-glance,pyq,progress,about}.html`, `pyq/<CODE>/`, `docs/analysis_report.md`, `scripts/sync-bundle.py`.
   - Canonical data model under `data/`: `courses.json`, `units/<CODE>.json`, `mcq/<CODE>.json`, `revision/<CODE>.json`, `pyq/index.json`, `bundle.js`.
   - Never break existing page filenames, URL hashes (`#overview`, `#units`, `#resources`, `#qb`, `#mcq`, `#revision`), or existing `localStorage` keys (`cs_progress_v1`, `cs_theme_v1`). Extend schemas backward-compatibly.
4. **Testing & Documentation**: For every implemented feature, add an automated unit/DOM/data test in `tests/`, ensure all tests pass cleanly, and update both `README.md` and `CHANGELOG.md` with semantic version bumps.
5. **Code Style**: Write clean, modular vanilla JS without redundant `//` comments.

---

## 100-FEATURE IMPLEMENTATION BACKLOG

### Category 1 — Study Tools & Active Learning (1–10)
1. **Spaced-Repetition Flashcard Deck**: Generate flip cards from every unit's `quickGlance` bullets and `keyConcepts` with Leitner box scheduling stored in `localStorage`. Acceptance: Users flip cards via click or Spacebar, rate Easy/Good/Again, and due counts persist across reloads.
2. **Interactive Formula Sheet Filter**: Add a dedicated formula-only drawer on `26MTC01`, `26PYC01`, and `26ECC40` pages with one-click copy. Acceptance: Formulas filter by unit and copy cleanly to clipboard with confirmation feedback.
3. **Pomodoro Study Timer in Header**: Add a non-intrusive 25/5 Pomodoro timer widget that logs focused minutes per course into `localStorage`. Acceptance: Timer runs across tab switches, supports pause/reset, and records session minutes on the Progress Dashboard.
4. **Unit Personal Notes Pad**: Allow students to save Markdown-lite personal notes per course and unit in `localStorage`. Acceptance: Notes autosave on blur/debounce and export alongside progress JSON.
5. **Bookmark & Star System**: Let students bookmark any unit, experiment, question bank item, or MCQ for quick review. Acceptance: A "Bookmarked" filter appears in Question Bank, MCQ Quiz, and Progress Dashboard.
6. **Lab Viva Flash-Drill Mode**: Add an interactive rapid-fire viva drill on all 5 practical course pages drawing from `experiments[].viva`. Acceptance: Prompts one viva question at a time with "Reveal Expected Points" and self-grade buttons.
7. **Interactive C Code Syntax Highlighter**: Highlight C code blocks in `26CSC01` and `26CSC02` using a lightweight zero-dependency client-side tokenizer. Acceptance: Keywords, types, strings, and numbers render with WCAG AA contrast in both light and dark modes.
8. **AutoCAD Command Cheat-Sheet Lookup (`26MEC02`)**: Add a searchable command/shortcut reference table (`LINE`, `OFFSET`, `ISOPLANE`, `OSNAP`, etc.) on `26MEC02.html`. Acceptance: Typing a command or shortcut filters rows live in under 50ms.
9. **Interactive Resistor Color-Code & Diode Drop Calculator (`26ECC40`/`26ECC41`)**: Provide an offline 4-band resistor color decoder and Zener regulator series-resistor calculator inside Unit I. Acceptance: Selecting bands outputs exact resistance + tolerance and validates against known test vectors.
10. **Reading Passage Comprehension Timer (`26EGC01`)**: Add a WPM (words-per-minute) skimming/scanning practice timer for `26EGC01` Unit II. Acceptance: Displays calculated WPM and reading-mode feedback upon stopping the timer.

### Category 2 — Quizzes, Assessments & Analytics (11–20)
11. **Randomized Question & Option Shuffling**: Add a toggle to shuffle MCQ question order and option order while tracking the true correct option index. Acceptance: Shuffled quizzes grade accurately and never lose explanation alignment.
12. **Custom Multi-Unit Quiz Builder**: Let students pick any combination of units, difficulty levels, and question count (10–40) to generate a custom quiz. Acceptance: Built quiz respects all selected filters and saves results to `localStorage`.
13. **Wrong-Answer-Only Retake Mode**: Add a "Retry Missed Questions" button after any MCQ quiz or Revision Test. Acceptance: Launches a targeted mini-quiz containing only previously missed IDs and updates mastery when solved.
14. **Confidence-Based Marking Mode**: Optional toggle letting students tag each MCQ answer as "Sure" or "Guess" before submission. Acceptance: Score report separates "Lucky Guesses" and "Confident Mistakes" into the revision list.
15. **Per-Unit Accuracy Heatmap**: Render an accessible SVG/CSS mastery grid on `pages/progress.html` showing accuracy per unit across all 10 courses. Acceptance: Color + numeric percentage labels ensure accessibility without relying on color alone.
16. **Study Streak & Daily Goal Tracker**: Track consecutive days with at least 1 completed unit or quiz in `localStorage`. Acceptance: Displays current streak, longest streak, and configurable daily target on Home and Progress pages.
17. **CIE & SEE Marks Predictor / SGPA Calculator**: Build a CBIT R26 Semester-1 SGPA estimator using exact course credits (total 20.5) and CIE (40/50) + SEE (60/50) inputs. Acceptance: Computes weighted grade points and SGPA accurately to 2 decimal places.
18. **Timed Exam Simulation Mode (No Instant Hints)**: Add a strict exam mode for Revision Tests that locks navigation until submission or timer expiry, with a question-palette navigator (Answered / Marked for Review / Unvisited). Acceptance: Question palette jumps to any question and auto-submits at `00:00`.
19. **Question Flagging & Difficulty Feedback**: Allow students to flag confusing or typo-prone MCQs locally for personal review. Acceptance: Flagged question IDs appear in a dedicated exportable JSON list on the Progress Dashboard.
20. **Course Readiness Score**: Compute a 0–100 readiness index per course combining unit completion (40%), average unit MCQ score (35%), and best revision test score (25%). Acceptance: Displays readiness score and next recommended action on every subject header.

### Category 3 — Previous Year Question Papers (PYQ) Tools (21–30)
21. **PYQ Topic Frequency Analyzer**: Tag PYQ questions by R26 unit and render a frequency chart showing high-weightage units per subject. Acceptance: Displays unit counts derived strictly from `data/pyq/index.json` metadata.
22. **Side-by-Side PYQ Viewer & Syllabus Matcher**: Add an inline PDF preview modal/split-view on `pages/pyq.html` alongside the R26 unit checklist for that subject. Acceptance: Works cleanly on desktop and falls back to native PDF link on mobile.
23. **PYQ Solved Status Checkbox**: Let students mark each official PYQ or R26 sample paper as "Attempted" or "Solved" with a timestamp in `localStorage`. Acceptance: Filter bar supports "Unsolved Only" view.
24. **Printable R26 Sample Paper Generator**: Add a "Print Formatted Exam Paper" button on every R26 sample paper card with official CBIT header layout (Time: 3 Hours, Max Marks: 60). Acceptance: Print preview hides navigation chrome and paginates Part A / Part B cleanly.
25. **Local PYQ Drag-and-Drop Metadata Helper**: Provide a client-side form on `pages/pyq.html` that generates a ready-to-paste `data/pyq/index.json` entry when a student selects a local PDF. Acceptance: Outputs valid JSON snippet and exact target folder path (`pyq/<CODE>/`).
26. **Regulation Diff Viewer (R20/R22 vs R26)**: Add a concise mapping table on `pages/pyq.html` explaining which R20/R22 topics carry over to R26 and which units are brand new (e.g., `26MTC01` Units IV–V, `26PYC01` Unit V, `26ECC40`). Acceptance: Clearly distinguishes overlapping vs new units.
27. **PYQ Question Search Integration**: Index all sample paper Part A/B questions and PYQ metadata inside the Home global search bar. Acceptance: Searching "evolute" or "SAR ADC" returns matching PYQ/sample paper entries.
28. **Timed 3-Hour SEE Mock Timer on Sample Papers**: Add an optional 180-minute countdown timer with 15-minute warning banner on each R26 sample paper. Acceptance: Timer persists across accidental refreshes via `sessionStorage`.
29. **PYQ Batch Download Manifest**: Generate a one-click checklist/manifest of all available PYQ PDFs per subject for offline tablet study. Acceptance: Lists relative paths and file availability status.
30. **Missing-PYQ Contribution Guide**: Add an expandable "How to contribute official R26 PYQs via GitHub PR" box on `pages/pyq.html`. Acceptance: Shows exact naming convention (`YYYY-Mon_CODE_Title.pdf`) and JSON schema.

### Category 4 — Search, Navigation & Information Architecture (31–40)
31. **Global Command Palette (`Ctrl+K` / `Cmd+K`)**: Add a keyboard-driven modal search accessible from every page (not just Home). Acceptance: Opens on `Ctrl+K`, supports Up/Down/Enter navigation, closes on `Esc`, and restores focus.
32. **Fuzzy Search & Typo Tolerance**: Upgrade search matching to tolerate 1-character typos (e.g., `Lagrange` / `Lagrang`, `Kirchoff` / `Kirchhoff`). Acceptance: Returns top ranked matches within 30ms across all 500+ items.
33. **Search Result Highlighting**: Bold/underline matched query substrings inside search results without breaking HTML escaping. Acceptance: XSS-safe rendering verified against `<script>` test strings.
34. **Breadcrumb Navigation Bar**: Add semantic `<nav aria-label="Breadcrumb">` trails on all subpages (`Home / Courses / 26MTC01`). Acceptance: Uses proper `aria-current="page"` on the active item.
35. **Next / Previous Course Footer Navigation**: Add bottom navigation links on each subject page to step cleanly through the 10 Sem-1 courses. Acceptance: Wraps cleanly from `26ECC41` back to `26MTC01`.
36. **Sticky Unit Table of Contents on Desktop**: Inside the Units tab, render a clean side/top anchor jump list for Units I–V or Experiments 1–15. Acceptance: Smooth-scrolls with `scroll-padding-top` clearance under the fixed header.
37. **Deep-Linkable Unit & Question URLs**: Support URL fragments like `pages/26MTC01.html#unit-3` or `#qb-26MTC01-QB-U3-01` that auto-switch to the right tab and highlight the target card. Acceptance: Reloading or sharing the URL lands directly on the item.
38. **Recently Viewed History**: Track the last 5 visited subjects/tabs in `localStorage` and display a "Continue Studying" strip on Home. Acceptance: Appears only after the first visit and updates live.
39. **Branch Syllabus Comparison Drawer**: Let students compare loaded IT Sem-1 courses against pending CSE/CIC/CSM/CSE-IoT/AI&DS branch notes side by side. Acceptance: Clearly marks verified common courses vs `[Scheme pending upload]`.
40. **Keyboard Shortcut Cheatsheet (`?`)**: Pressing `?` outside text inputs opens a compact modal listing all portal shortcuts (`Ctrl+K`, `t` theme toggle, arrow tabs, quiz keys `1–4`). Acceptance: Fully keyboard-trapped modal with `Esc` dismissal.

### Category 5 — Accessibility & Inclusive Design (41–50)
41. **Font-Size & Line-Height Reader Controls**: Add `A- / A / A+` reading scale controls persisted in `localStorage` without breaking layout grids. Acceptance: Scales body text cleanly from `15px` to `20px` with zero horizontal overflow at `320px`.
42. **Dyslexia-Friendly Reading Mode Toggle**: Optional toggle increasing letter-spacing (`0.04em`), word-spacing (`0.12em`), and line-height (`1.8`). Acceptance: Persists in `localStorage` and preserves WCAG AA contrast.
43. **High-Contrast Mode Theme**: Add a third WCAG AAA high-contrast theme (`data-theme="high-contrast"`) alongside Light and Dark. Acceptance: All text/border contrasts exceed 7:1.
44. **Full Keyboard Quiz Operation**: Allow selecting options with keys `1`–`4`, moving between questions with `J`/`K`, and submitting with `Ctrl+Enter`. Acceptance: Focus ring stays visible and never hides under the fixed header.
45. **ARIA Live Regions for Dynamic Updates**: Add `aria-live="polite"` status announcers for search result counts, filter updates, quiz scores, and unit completion toggles. Acceptance: Screen readers announce state changes immediately without stealing focus.
46. **Reduced-Motion System Sync**: Respect `prefers-reduced-motion: reduce` automatically plus expose an explicit "Reduce Motion" toggle in settings. Acceptance: Disables all CSS transitions and smooth-scroll jumps when enabled.
47. **Accessible Data Tables with Captions & Scopes**: Ensure every CO–PO matrix and observation table includes `<caption>`, `scope="col"`, and `scope="row"`. Acceptance: Passes automated accessibility audit with zero table structure warnings.
48. **Skip-to-Tabs & Skip-to-Quiz Landmarks**: Add secondary skip links on subject pages to jump directly to the tab list or active panel. Acceptance: Visible on keyboard focus and properly ordered.
49. **Color-Blind Safe Quiz Feedback Icons**: Pair every green/red quiz feedback border with explicit SVG check/cross icons and text labels (`Correct` / `Incorrect`). Acceptance: Meaning remains 100% clear in grayscale simulation.
50. **Print-Optimized A4 Study Sheet CSS**: Enhance `@media print` across all subject pages so Unit Notes, CO–PO tables, and Lab Templates print cleanly without split cards or dark backgrounds. Acceptance: Print preview renders crisp black-on-white typography with clean page breaks.

### Category 6 — Offline-First, PWA & Local Storage Resilience (51–60)
51. **Progressive Web App Manifest (`manifest.webmanifest`)**: Add installable PWA metadata with icons generated from `assets/favicon.svg`. Acceptance: Passes Lighthouse installability criteria when hosted on GitHub Pages.
52. **Offline Service Worker (`sw.js`)**: Cache all HTML, CSS, JS, JSON, and SVG assets with stale-while-revalidate for zero-network GitHub Pages usage (gracefully skipped on `file://`). Acceptance: Portal loads 100% offline after first visit on HTTPS/localhost.
53. **Offline Status Indicator Pill**: Show a subtle status pill in the footer (`Offline Ready` / `Local File Mode`). Acceptance: Accurately reflects `navigator.onLine` and `location.protocol`.
54. **Progress JSON Import & Merge**: Add an "Import Progress JSON" file picker on `pages/progress.html` with schema validation and Merge vs Replace choice. Acceptance: Rejects malformed JSON gracefully and restores imported history.
55. **Cross-Tab Storage Sync**: Listen to the browser `storage` event so completing a unit or toggling theme in one tab updates other open tabs immediately. Acceptance: Theme and completion counters stay synchronized across 2 open tabs.
56. **LocalStorage Quota Guard & Backup Reminder**: Detect `QuotaExceededError` gracefully and show a non-blocking banner if storage exceeds 80% or hasn't been backed up in 14 days. Acceptance: Never throws unhandled exceptions when storage is full or disabled (private mode).
57. **Printable Offline Backup QR / Sync Code**: Encode compact unit-completion bitmask (35 bits) into a short copyable sync code (`CS1-XXXX`) to transfer progress between laptop and phone without a backend. Acceptance: Decoding the code restores exact unit completion state.
58. **Zero-CDN Guarantee Check**: Enforce zero external font, script, or image requests so air-gapped exam prep has zero stalled network calls. Acceptance: Automated check verifies zero `http://` or `https://` `<script>`, `<link rel="stylesheet">`, or `<img>` tags.
59. **Data Schema Version Migration**: Add a `schemaVersion` field to `cs_progress_v1` with automatic forward migration on load. Acceptance: Existing v1 payloads upgrade cleanly without data loss.
60. **Bulk Offline Bundle Builder (`scripts/sync-bundle.py` watch mode)**: Add `--check` and `--minify` flags to `scripts/sync-bundle.py` for CI and local authoring. Acceptance: `--check` exits non-zero if `data/bundle.js` is out of sync with `/data/*.json`.

### Category 7 — Content Authoring & Local Admin Studio (61–70)
61. **Local Question Authoring Studio (`pages/studio.html`)**: Offline page allowing CRs/faculty to draft new MCQs or Question Bank items with live preview and JSON export. Acceptance: Validates 4 options, valid answer index `0–3`, unique ID, and non-empty explanation before export.
62. **Branch Scheme Uploader & Validator**: Offline tool in `pages/studio.html` to import a new branch JSON (e.g., CSE or AI&DS) and preview how it merges into `data/courses.json`. Acceptance: Validates credit sum and required course fields before generating updated JSON.
63. **Syllabus Source-Gap Tracker View**: Render `docs/analysis_report.md` source gaps (`[Source needed]`) as an interactive checklist inside `pages/about.html`. Acceptance: Clearly lists every missing item and links to the relevant course.
64. **Bulk CSV-to-MCQ JSON Converter**: Client-side CSV parser in `pages/studio.html` converting spreadsheet MCQ rows into `data/mcq/<CODE>.json` format. Acceptance: Flags malformed rows with exact line numbers and exports clean JSON.
65. **Duplicate Question Detector**: Automated check in Studio and CI that detects duplicate or near-duplicate question text (>85% token overlap) across `/data/mcq/*.json`. Acceptance: Reports exact conflicting question IDs.
66. **Lab Observation Sheet CSV Exporter**: On all 5 practical pages, let students type trial readings into an interactive observation table and download a `.csv` or printable lab record sheet. Acceptance: Computes mean/derived columns where applicable and downloads valid UTF-8 CSV.
67. **CO–PO Attainment Self-Tracker**: Allow students to view which Course Outcomes (CO1–CO5) their quiz performance maps to. Acceptance: Aggregates accuracy by CO tag and highlights weak COs.
68. **Custom Exam Countdown Widget**: Let students enter their CBIT Cycle Test / SEE exam dates in `localStorage` and see days remaining per subject on Home. Acceptance: Displays clean countdown badges and supports editing/clearing dates.
69. **Study Schedule / Revision Planner**: Generate an automatic 7-day or 14-day pre-exam study plan distributing remaining incomplete units and weak topics across days. Acceptance: Renders an actionable day-by-day checklist saved in `localStorage`.
70. **JSON Schema Definitions (`/data/schemas/*.schema.json`)**: Add formal JSON Schema files for `courses`, `units`, `mcq`, `revision`, and `pyq` data files. Acceptance: Automated validator verifies 100% of `/data/*.json` files against their schemas.

### Category 8 — UX Polish & Micro-Interactions (71–80)
71. **Smooth Tab Indicator & Panel Focus Management**: Focus the active tab panel heading or top landmark cleanly when navigating via deep links without jarring jumps. Acceptance: Keyboard and pointer tab transitions feel instant and predictable.
72. **Copy-to-Clipboard Toast Notification**: Add a minimal, non-blocking bottom-right toast (`role="status"`) for copy, export, and save actions. Acceptance: Auto-dismisses after 2.5 seconds and respects `prefers-reduced-motion`.
73. **Back-to-Top Control on Long Pages**: Show a subtle 44x44 "Top" button after scrolling past 1.5 viewports on subject and Quick Glance pages. Acceptance: Keyboard accessible and hides automatically near the top.
74. **Collapsible Worked Examples & Step-by-Step Reveal**: Let students reveal worked examples one step at a time instead of seeing the final numerical answer immediately. Acceptance: "Next Step" and "Show All" controls work without layout shift.
75. **Collapsible Experiment Cards with Progress Checkboxes**: Allow students to check off each of the 10–15 lab experiments completed in K-Block labs, tracking against the minimum threshold (e.g., `12/15` for `26PYC02`, `10/12` for `26ECC41`). Acceptance: Displays live `X / min required` progress bar.
76. **Empty-State Guidance Cards**: Ensure filtered Question Banks, PYQs, or Progress views with zero matches show clear recovery buttons ("Clear Filters" / "Take First Quiz"). Acceptance: Zero blank white boxes anywhere in the portal.
77. **System Theme Auto-Detection on First Visit**: Respect `prefers-color-scheme: dark` on first load before any manual override is saved to `localStorage`. Acceptance: Manual Light/Dark clicks always override system preference thereafter.
78. **Compact vs Comfortable Density Toggle**: Let desktop power users toggle compact card padding when scanning 40+ questions. Acceptance: Preserves 16px body text floor and 44px button height per Taste Skill rules.
79. **Keyboard-Navigable Course Quick-Switcher**: Add a subject dropdown in the subject header to jump directly between any of the 10 courses while staying on the same tab (e.g., `26MTC01#mcq` -> `26PYC01#mcq`). Acceptance: Preserves current tab hash across course switches.
80. **Clean Print Header with Student Roll Number (Optional Local Field)**: Allow students to optionally enter their name/roll number locally so printed Quick Glance sheets and Lab Observation tables carry a neat header. Acceptance: Stored strictly in `localStorage`, never transmitted anywhere.

### Category 9 — Performance, SEO & Static Site Quality (81–90)
81. **Per-Course Lazy Data Loading on HTTP**: When served over `http://` or `https://` (GitHub Pages), load only the active course's JSON files on demand instead of the full `bundle.js`, while retaining `bundle.js` fallback for `file://`. Acceptance: Cuts initial network payload on GitHub Pages by >70%.
82. **Search Index Precomputation**: Precompute a lightweight search index (`data/search-index.json`) via `scripts/sync-bundle.py` so Home search initializes in `< 5ms`. Acceptance: Search responsiveness stays instantaneous even with 1,000+ questions.
83. **Zero Cumulative Layout Shift (CLS = 0)**: Reserve explicit dimensions for dynamic containers, stat panels, and progress bars before JS hydration. Acceptance: CLS measures `0.00` at 1440px and 390px viewports.
84. **Canonical Meta & OpenGraph Tags on All 15 Pages**: Add unique `<title>`, `<meta name="description">`, `og:title`, `og:description`, `og:type`, and `twitter:card` tags on every page. Acceptance: Automated meta linter passes with zero duplicate titles or descriptions.
85. **Static `sitemap.xml` and `robots.txt`**: Generate a clean `sitemap.xml` covering all 15 HTML pages for GitHub Pages discoverability. Acceptance: Valid XML syntax and relative/configurable base URL.
86. **JSON-LD Structured Data (`Course` & `EducationalOrganization`)**: Embed valid Schema.org JSON-LD on `index.html` and subject pages. Acceptance: Valid JSON-LD syntax verified by parser test.
87. **CSS Custom Property Audit & Minified Production Build Script**: Add an optional `scripts/build-dist.py` that strips whitespace from CSS/JS into `dist/` without altering readable source files. Acceptance: Source files remain clean while `dist/` reduces asset weight by >=25%.
88. **Image & SVG Optimization Gate**: Enforce inline/local SVG icons under 4KB each and forbid unoptimized raster assets. Acceptance: Automated asset-size script passes in CI.
89. **Scroll-Performance Passive Event Listeners**: Ensure all scroll/touch listeners use `{ passive: true }` and debounce search inputs at `120ms`. Acceptance: Zero main-thread jank on mobile devices.
90. **404 Fallback Page (`404.html`)**: Add a styled GitHub Pages `404.html` with global search and links back to Home and all 10 courses. Acceptance: Matches Taste Skill design system and has zero broken links.

### Category 10 — Automated Testing, CI & Quality Gates (91–100)
91. **HTML Link & Asset Integrity Checker (`tests/check_links.py`)**: Crawl all HTML files and verify every internal `href`, `src`, and `pyq/*.pdf` reference exists on disk. Acceptance: Exits 0 with zero broken links.
92. **MCQ Answer & Schema Integrity Suite (`tests/check_mcq.py`)**: Validate every MCQ has 4 unique options, integer answer in `0..3`, unique ID, valid `unit`, valid `difficulty`, valid `source`, and non-empty explanation. Acceptance: Runs in `< 1s` and catches malformed entries immediately.
93. **Syllabus Credits & Hours Invariant Test (`tests/check_syllabus.py`)**: Assert total courses == 10, theory == 5, practicals == 5, total credits == `20.5`, total clock hours == `27`, and CO–PO matrix row lengths match headers. Acceptance: Prevents accidental syllabus drift.
94. **Taste Skill Palette & Zero-Violet CSS Linter (`tests/check_taste.py`)**: Parse `css/styles.css` to verify zero violet/lavender hex/hsl/oklch values, `>= 16px` body size, and `>= 44px` button/tap targets. Acceptance: Fails CI if violet hues or sub-16px body styles are introduced.
95. **WCAG AA Contrast Ratio Verifier (`tests/check_contrast.py`)**: Compute WCAG contrast ratios for all foreground/background CSS variable pairs in Light, Dark, and High-Contrast themes. Acceptance: Asserts `>= 4.5:1` for normal text and `>= 3:1` for UI borders/focus rings.
96. **JavaScript Syntax & Clean-Code Linter (`tests/check_js.mjs`)**: Run Node syntax checks (`node --check`) on every JS file and verify zero `console.log` leftovers and zero `//` comments. Acceptance: Passes cleanly across all `js/*.js` files.
97. **Headless DOM Smoke Test (`tests/test_dom.mjs`)**: Exercise Home search, branch switching, subject tab switching, MCQ quiz scoring, Revision Test weak-topic generation, and `localStorage` persistence in a headless browser. Acceptance: Verifies zero runtime `console.error` or uncaught exceptions across all 15 pages.
98. **Mobile Viewport Overflow Test (`320px`, `390px`, `768px`, `1440px`)**: Assert `document.documentElement.scrollWidth <= window.innerWidth` across all 15 pages at every breakpoint. Acceptance: Zero horizontal overflow on any screen size.
99. **Offline Bundle Freshness Test (`tests/check_bundle.py`)**: Verify `data/bundle.js` matches the exact serialized content of `/data/*.json`. Acceptance: Fails immediately if a JSON file is edited without running `scripts/sync-bundle.py`.
100. **GitHub Actions CI Workflow (`.github/workflows/ci.yml`)**: Run all tests (`tests/check_*.py`, `tests/check_js.mjs`) automatically on every push and pull request to `main`. Acceptance: Green CI badge documented in `README.md`.
