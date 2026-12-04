# Contributing to Chaitanya Saraswati

Thank you for helping keep this R26 study portal accurate, fast, accessible, and offline-capable.

## Local Setup

1. Ensure you are running **Node.js 22.x** (matching `.nvmrc`) and **Python 3.12+**.
2. Install Node and Python dev dependencies cleanly:
   ```bash
   npm ci
   pip install -r requirements-dev.txt
   ```
3. Build client bundles before opening HTML pages locally or running browser smoke tests:
   ```bash
   npm run build:web
   ```
4. Optionally copy `.env.example` to `.env` if you are testing authenticated Supabase cloud sync against a personal project.

## Code & Style Rules

- **Clean ES Modules (`js/`, `api/`, `packages/platform-bridge/`)**:
  - Zero `//` single-line comments or `console.log` calls in shipped runtime code (`node tests/check_js.mjs` enforces this). Use `/** JSDoc */` block comments instead.
  - Zero empty `catch` blocks; route recoverable runtime faults to `reportError(...)` where appropriate.
  - Keep client modules focused and well below 500 lines (`< 500`), separating pure testable calculations (`js/logic/`, `js/core/`) from DOM rendering (`js/features/`, `js/ui/`, `js/render/`).
  - Add JSDoc `@param` / `@returns` annotations so `npm run typecheck` (`tsc --project tsconfig.json`) passes with zero errors.
  - Keep Warm Paper + Ink-Teal + Ochre taste-skill palette (no violet/lavender/purple anywhere) and WCAG AA contrast (`>= 4.5:1` text, `>= 3:1` UI controls, `>= 44px` tap targets).

## Updating Course Data, MCQs, or Study Materials

1. Edit the canonical JSON files in `data/` (`data/courses.json`, `data/units/*.json`, `data/mcq/*.json`, `data/revision/*.json`, `data/materials/index.json`, `data/pyq/index.json`).
2. Regenerate `data/bundle.js` (used for offline `file://` support) and `data/search-index.json`:
   ```bash
   python3 scripts/sync-bundle.py
   ```
3. Verify schema and content checks:
   ```bash
   python3 tests/check_links.py
   python3 tests/check_mcq.py
   python3 tests/check_syllabus.py
   python3 tests/check_bundle.py
   ```

## Commit Message Convention

We follow [Conventional Commits](https://www.conventionalcommits.org/) enforced by Commitlint in CI:

```text
<type>[optional scope]: <short imperative description>
```

Allowed types: `feat`, `fix`, `refactor`, `test`, `docs`, `chore`, `style`, `ci`, `security`, `perf`, `build`, `revert`.

## Pre-PR Verification Checklist

Run the full check sequence locally before pushing:

```bash
npm run lint
npm run format:check
npm run typecheck
npm test
npm run build
npm run test:all
```
