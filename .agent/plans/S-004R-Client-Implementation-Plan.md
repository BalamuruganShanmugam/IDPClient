# S-004R Client Implementation Plan

**Specification:** S-004R (Client) · **Status:** READY_FOR_CLIENT_WORK_PACKAGE_EXECUTION
**Companions:** `S-004R-Client-Feature-Decomposition.md`, `S-004R-Client-Backlog.md`
**Rules:** one package in flight; test first; minimal diff; protected components additive-only after characterization tests; never weaken a gate; `NOT RUN` is never `PASS`; gate failure means ask the user. Branch `IDP-<ID>`, commit `<ID>: <summary>`.

# 1. Work Packages

Common acceptance for every package: build, lint and tests green; protected component characterization suite unchanged and green; no edits to protected files except the listed exceptions.

## WP-CS004R-01 Foundations
- **Scope:** characterization tests for `DocumentViewerPanel`, `HighlightService`, selection services, `ExtractionFieldsGrid` read-only rendering (Lock P1); MSW handlers and fixtures for server DTOs (P8); folder layout; DTO/enum types; `reviewSession` slice skeleton.
- **Acceptance:** characterization tests pass against unmodified code; fixtures cover every endpoint and ProblemDetails status; no `src` behavior change.
- **Prerequisites:** none · **Blocked by:** none · **Enables:** all · **Parallel:** none (first).
- **Server deps:** none (RD, AP: not applicable).

## WP-CS004R-02 Review API layer
- **Scope:** review HTTP helper (bearer token, correlation id, ETag capture, ProblemDetails parser) next to `requestJson`; typed functions for the 11 endpoints; mappers DTO to view model (percent confidence, enum labels); mutation helpers send `rowVersion` in body, no `If-Match`.
- **Acceptance:** every endpoint function tested against MSW; ProblemDetails status/type-suffix mapping; ETag quotes stripped; `requestJson` untouched.
- **Prerequisites:** 01 · **Blocked by:** 01 · **Enables:** 03 (types), 05-12 · **Parallel:** 04.
- **Server deps:** AP (paging tolerant parser; confirmation not required).

## WP-CS004R-03 Compatibility layer
- **Scope:** one shared `fieldId` mapper; selection service/slice prefer `fieldId`; `HighlightService` page-unit scaling; `DocumentViewerPanel` optional `documentUrl` and `DocumentViewerService.loadDocument` optional `sourceUrl` (A1 exception). Absent props keep legacy path byte-identical.
- **Acceptance:** all WP-01 characterization tests pass unmodified; new tests for `documentUrl` present path (skips `/content` check), `fieldId` selection, highlight scaling; `HighlightOverlayLayer` untouched unless scaling cannot live in `HighlightService` (then recorded exception).
- **Prerequisites:** 01, 02 types · **Blocked by:** 01 · **Enables:** 06 · **Parallel:** 04, 05.
- **Server deps:** DU (non-blocking).

## WP-CS004R-04 Permissions
- **Scope:** `authSlice.permissions?: string[]` (optional), `usePermissions`, helpers for Review.Read/Edit/Approve/Assign/Manage/Audit.Read (names per server spec).
- **Acceptance:** mock auth yields permissions; hidden vs disabled rules per spec; legacy auth consumers unaffected.
- **Prerequisites:** 01 · **Enables:** 05-12 · **Parallel:** 02, 03.
- **Server deps:** none.

## WP-CS004R-05 Review queue
- **Scope:** `/review/queue` route beside legacy routes; tabs, server paging/sort/filter, queue item view model, lock/assignee indicators, open-in-workspace link; reviews are keyed by `reviewId`.
- **Acceptance:** each tab maps to correct query; empty/error/loading states; legacy `/review/queue`-adjacent processing routes still resolve; routing tests.
- **Prerequisites:** 02, 04 · **Blocked by:** 02, 04 · **Enables:** 06 entry, 12 · **Parallel:** 03.
- **Server deps:** none. Note: Lock records existing `/review/queue` as a processing monitor; the route decision (Lock Section 6) is applied here and must preserve legacy behavior.

## WP-CS004R-06 Read-only workspace
- **Scope:** `/review/:reviewId`; `ReviewWorkspacePage` `reviewId` mode via review adapter; viewer loads from `documentUrl`; grid shows server fields (read-only); header, reason chips, status; splits page by component without changing legacy mode.
- **Acceptance:** field click navigates/highlights as before; legacy workspace route unchanged; 404/403 mapped; viewer preservation tests green.
- **Prerequisites:** 03, 04, 05 · **Blocked by:** 03 · **Enables:** 07, 08, 10, 11 · **Parallel:** 12.
- **Server deps:** DU.

## WP-CS004R-07 Locking
- **Scope:** lock acquire on open, refresh timer, release on leave, banner (lockedBy/expiresAt), 423 handling, best-effort `keepalive` unlock on unload; lock not governed by `rowVersion`.
- **Acceptance:** read-only fallback when locked by another; expiry handling; refetch to learn lock state; fake-timer tests.
- **Prerequisites:** 06 · **Enables:** 08, 09 · **Parallel:** 10, 11, 12.
- **Server deps:** none.

## WP-CS004R-08 Draft editing
- **Scope:** `ExtractionFieldsGrid` optional editable props (row key `fieldId`, dirty/Modified markers, error markers); `reviewSession` draft store; draft PUT with `rowVersion`; serialized saves; dirty-navigation guard; 409 `state-conflict` Reload dialog preserving non-conflicting edits; server validation messages.
- **Acceptance:** default grid render unchanged without props; two quick saves serialized with new `rowVersion`; conflict never auto-retried; required-field rules come only from server.
- **Prerequisites:** 07 · **Enables:** 09 · **Parallel:** 10, 11, 12.
- **Server deps:** none.

## WP-CS004R-09 Approve / Reject
- **Scope:** approve dialog (blocking 422 `errors[]` to rows), reject dialog (reason, note), send `rowVersion`, refetch workspace after success, terminal-state read-only view, 409 terminal `currentStatus` handling.
- **Acceptance:** permission gating; failed approve leaves edits intact; terminal state disables editing; reject requires reason.
- **Prerequisites:** 08 · **Enables:** 13 · **Parallel:** 10, 11, 12.
- **Server deps:** none.

## WP-CS004R-10 Assignment (phase 1, abstraction)
- **Scope:** `ReviewerLookupProvider` `{search, isAvailable}`; `SelfReviewerProvider` (current `sub`); `AssignmentService` and Assignment Dialog consuming only the provider; "Assign To Me"; picker hidden/disabled with message "Reviewer directory is not available. You can assign reviews to yourself only."; reassign disabled; manager lock-release warning copy; 422 inline.
- **Acceptance:** swapping in a fake directory provider in tests enables picker/reassign/search/filter with no change to dialog, service, workspace or queue; no hard-coded self-only branches outside the provider.
- **Prerequisites:** 06, 04 · **Enables:** 13; phase 2 later · **Parallel:** 07-09, 11, 12.
- **Server deps:** **RD** affects phase 2 only (S-004R-DEP-001); phase 2 is out of this plan's critical path.

## WP-CS004R-11 Audit
- **Scope:** History tab, `GET /audit` paged ascending, filters `eventType`, `fieldId`, timeline rendering of `fieldChanges`/`changes`, client-side CSV/JSON export from pages; gated by Review.Audit.Read.
- **Acceptance:** tolerant of unlisted paging fields; export covers all pages; permission-gated.
- **Prerequisites:** 06, 04 · **Enables:** 13 · **Parallel:** 07-10, 12.
- **Server deps:** **AP** (non-blocking).

## WP-CS004R-12 Statistics
- **Scope:** stats strip on queue from `/stats` (byStatus, byReason, average duration, oldest needs-review).
- **Acceptance:** null-safe; refresh on tab change; no effect if permission lacks.
- **Prerequisites:** 05 · **Enables:** 13 · **Parallel:** 06-11.
- **Server deps:** none.

## WP-CS004R-13 Integration and error handling finalization
- **Scope:** full ProblemDetails table (400/401/403/404/409/412?/422/423/500/network) per spec Section 17; end-to-end workflow tests across queue, open, lock, edit, save, approve/reject, audit; protected-component regression sweep.
- **Acceptance:** all test categories in Section 3 present and green; no unmapped status; Toast never the only channel for actionable errors.
- **Prerequisites:** 05-12 · **Enables:** 14.
- **Server deps:** none.

## WP-CS004R-14 Production hardening
- **Scope:** accessibility (keyboard, focus, ARIA live for errors), responsive layout, performance (large field lists, query caching), unload behavior, docs and runbook update, rollout switch if used.
- **Acceptance:** accessibility checks pass; documented performance budget met; docs updated.
- **Prerequisites:** 13.
- **Server deps:** none.

# 2. Dependency Graph

```text
01 ──► 02 ──► 03 ─────────────┐
 │     │                      ▼
 ├──► 04 ──► 05 ──► 12      06 ──► 07 ──► 08 ──► 09 ──┐
 │            └──────────────► 06      │                │
 │                             ├──► 10 (phase 1) ───────┤
 │                             └──► 11 ─────────────────┤
 └─────────────────────────────────────────────────────►13 ──► 14
 Phase 2 assignment (post RD) ──► extends 10, no redesign
```

| WP | Prerequisites | Blocked by | Enables | Parallel with |
|----|---------------|-----------|---------|---------------|
| 01 | none | none | all | none |
| 02 | 01 | 01 | 03, 05-12 | 04 |
| 03 | 01, 02 | 01, 02 | 06 | 04, 05 |
| 04 | 01 | 01 | 05-12 | 02, 03 |
| 05 | 02, 04 | 02, 04 | 06, 12 | 03 |
| 06 | 03, 04, 05 | 03, 05 | 07-11 | 12 |
| 07 | 06 | 06 | 08, 09 | 10, 11, 12 |
| 08 | 07 | 07 | 09 | 10, 11, 12 |
| 09 | 08 | 08 | 13 | 10, 11, 12 |
| 10 | 04, 06 | 06 | 13 | 07-09, 11, 12 |
| 11 | 04, 06 | 06 | 13 | 07-10, 12 |
| 12 | 05 | 05 | 13 | 06-11 |
| 13 | 05-12 | 09, 10, 11, 12 | 14 | none |
| 14 | 13 | 13 | release | none |

**Server dependencies:** RD (non-blocking; WP-10 phase 2 only), AP (non-blocking; WP-11), DU (non-blocking; WP-03, 06). No package is blocked by a server item.

# 3. Testing Strategy

Tooling: project test runner with MSW handlers from WP-01; Syncfusion components mocked only where jsdom cannot render, using real stores/services.

| Category | Coverage | WPs |
|----------|----------|-----|
| Unit | mappers (DTO, enum, percent), ProblemDetails parser, ETag/rowVersion, permission helpers, lookup providers | 02, 03, 04, 10 |
| Component | queue tabs/grid, workspace header, banner, grid editable props, dialogs | 05-11 |
| Integration | queue to workspace to save/approve against MSW | 13 |
| Routing | new routes resolve; legacy routes unchanged; deep link `/review/:reviewId` | 05, 06, 13 |
| Permission | each of six permissions hide/disable matrix | 04, 07-11 |
| Concurrency | 409 conflict, serialized saves, stale `rowVersion` | 08, 09 |
| Review workflow | open, lock, edit, save, approve, reject, terminal | 13 |
| Viewer preservation | characterization suite from WP-01 re-run every package | all |
| Navigation | field click navigates page, selection by `fieldId` | 03, 06 |
| Highlight | scaling, selection highlight, no regression | 03, 06 |
| Draft | dirty tracking, serialized save, guard, conflict merge | 08 |
| Locking | acquire/refresh/expire/423/unload | 07 |
| Approval | 422 mapping to rows, success refetch, terminal | 09 |
| Assignment | self-assign, disabled picker message, provider swap enables picker | 10 |
| Audit | paging, filters, tolerant fields, export | 11 |
| ProblemDetails | each status/type suffix, unknown status as 500 | 02, 13 |
| ETag | header capture, quotes stripped, body `rowVersion`, refetch after approve/reject | 02, 08, 09 |

Test-first: tests are written from the behavior spec and fixtures before the implementation they cover.

# 4. Validation Strategy (per work package)

| Validation | Definition | Gate |
|------------|------------|------|
| Build | project build succeeds, type-check clean | `harness.py gate run --lane inner` |
| Lint | linter clean on touched files, no suppressions added | same |
| Unit | package unit tests green | same |
| Integration | package-level MSW integration tests green (full suite in 13) | same |
| Regression | complete existing suite green, unmodified | same |
| Architecture | no second viewer, no `ReviewWorkbenchPage`/`review.validation.ts` import, review code only under approved folders, `requestJson` unchanged, assignment only via provider | review checklist and grep-based check |
| Protected component | `git diff` on protected files shows only listed A1/selection/highlight additions; WP-01 characterization suite green and unmodified | diff check per package |

If any validation cannot run, record `NOT RUN` and ask the user; never auto-skip.

# 5. Implementation Roadmap

**Critical path:** 01 → 02 → 03 → 06 → 07 → 08 → 09 → 13 → 14 (05 and 04 join before 06).

| Milestone | Packages | Outcome |
|-----------|----------|---------|
| M1 Safety net and plumbing | 01, 02, 04 | Characterization tests, API layer, permissions |
| M2 Browse | 03, 05, 12 | Compatibility layer, queue, statistics |
| M3 Read | 06 | Read-only workspace over existing viewer |
| M4 Work | 07, 08, 09 | Lock, edit, draft, approve/reject |
| M5 Complete features | 10, 11 | Assignment phase 1, audit |
| M6 Ship | 13, 14 | Integration, hardening |

**High risk:** 03 (touches protected components), 06 (794-line page, legacy preservation), 08 (grid extension, concurrency). **Medium:** 02, 05, 07, 09, 13. **Low:** 01, 04, 10, 11, 12, 14.

Suggested order: 01, 02, 04, 03, 05, 06, 07, 08, 09, 10, 11, 12, 13, 14 (10, 11, 12 may run in parallel after their prerequisites if capacity allows, but one package per task in flight).

# 6. Risks

| Risk | Impact | Mitigation |
|------|--------|-----------|
| Additive exceptions regress the viewer | High | WP-01 characterization first; optional props default to legacy |
| Large page split changes legacy behavior | High | review mode isolated by `reviewId`; legacy tests unmodified |
| `/review/queue` route collision with processing monitor | Medium | resolve in WP-05 per Lock Section 6, preserve legacy |
| `documentUrl` not byte-serving | Medium | DU confirmation; fixtures cover; fallback is a server fix |
| Audit paging field names differ | Low | tolerant parser, confirm AP |
| Reviewer Directory delayed | Low | provider abstraction; phase 1 shipped |
| Lock expiry races / unload unlock unreliable | Medium | server-side expiry, refetch on 423 |
| Syncfusion jsdom limits | Medium | mock wrapper only, test services/stores directly |

# 7. Implementation Readiness Assessment

- Architecture approved (`APPROVED_FOR_CLIENT_IMPLEMENTATION`); all 22 gaps closed; protected registry fixed.
- All server dependencies are non-blocking and have defined client-side handling.
- Preconditions P1 and P8 are WP-01; P3, P4 are WP-02 and WP-04; P2, P7 are confirmations only.
- Each package has scope, acceptance, dependencies and validation.
- Open assumption: the task-id prefix (`IDP-<ID>`) and ADO/issue ids per package are assigned at task creation, not here. The Context Gate (`harness.py context start feature`) must be run per task before reading `src/**`.

**Assessment:** ready.

# 8. Recommended First Work Package

**WP-CS004R-01 Foundations.** Lowest risk, zero behavior change, unblocks everything, and creates the protected-component safety net that makes WP-03 and WP-06 safe.

## Final Status

**READY_FOR_CLIENT_WORK_PACKAGE_EXECUTION**
