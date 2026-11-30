# Redesign Log

## Baseline (Phase 1) - Date: 2026-11-30

### Environment & Test Results
- **Git Commit:** `c9afeea` (baseline: before redesign)
- **Client Build (`npm run build`):** PASSED successfully (`vite build` completed in 352ms).
- **Client Lint (`npm run lint`):** Pre-existing condition — no `lint` script defined in `client/package.json`.
- **Server Tests (`npm test`):** PASSED successfully (20 tests passed, 0 failures).
- **API Calls Catalogued:** 143 API calls listed in `client/redesign-baseline/api-calls.txt`.
- **Portals Documented:** 7 portals documented in `client/redesign-baseline/features.md`.

### Pre-existing Notes
- No pre-existing console errors or test failures.
- Client uses React 19 + Vite.
- Server uses Express + MongoDB (unit tests passing via Node test runner).
