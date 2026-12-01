# Implementation Plan: Client Integration - Phase 2

```text
Agent:              task-planner
Specification:      openspec/architecture/asynchronous-processing/Client-Phase-2-UX-Enhancements.md
Module:             Processing
Spec Owner:         Processing
Roadmap Phase:      Phase 2 - Processing lifecycle (after S-003A Phase 1, which is implemented)
Hand-off to:        frontend-implementer
```

## 1. Implementation Readiness Assessment
**Implementation Readiness: PASS**

| Gate | Result | Basis |
|---|---|---|
| Ownership | PASS | All 11 in-scope items are Processing-owned. Repository grid/columns/navigation (S-003R) and read-only workspace (S-004R) are excluded. |
| Dependency | PASS | S-003A Phase 1 is present: `src/models`, `DocumentStatusService`, `useDocumentStatusQuery`, `LifecycleStatusBadge`, `LifecycleProgress`, `ProcessingStateView`, review-workspace gating. |
| Roadmap | PASS | Phase 2, after Phase 1. S-003B and S-004 are forward references only. |
| Architecture | PASS | Client-only. No new endpoint or route. The failure fields extend the existing `GET /documents/{id}/status`. |
| Runtime | NOT RUN | `runtime-enforcer.mjs` rewrites protected manifests, so it was not executed. `RUNTIME-STATE.yaml` records ready/pass. Note: `.agent/runtime/harness.yaml` does not exist. |

Open items (non-blocking):
- **OI-1**: server must return `failureReason`, `failureCode`, `lastUpdatedUtc`. The spec defines fallbacks, so the client works without them.
- **OI-2**: spec section "Step 14" is titled "Repository Lifecycle Components". Treat it as shared components only.

## 2. Component Reuse Report
| Component | Existing? | Syncfusion equivalent | Strategy | Decision |
|---|---|---|---|---|
| StatusBadge | `LifecycleStatusBadge` (features/document-status), plus the legacy `StatusBadge` in document-repository and processing-status | none (`Badge` is a local wrapper) | Extend `LifecycleStatusBadge`: add icon prefix (check, warning, cross) and aria-label. Re-export as the shared `StatusBadge`. Do not touch the other two. | Extend |
| ProgressBar | `ProgressBarComponent` in `SyncfusionWrappers` (plain div); `@syncfusion/ej2-react-progressbar` is installed; `ProcessingStateView` draws its own bar | ProgressBar (linear) | Wrap the Syncfusion ProgressBar (8px, radius 999px, 300ms ease-out) in a new shared `ProgressBar`. Fall back to the existing div wrapper if the Syncfusion bar can't meet the 8px/radius/aria spec in jsdom. | Wrap |
| ProgressSummary | none | Card (CSS only) | New; composes ProgressBar + StatusBadge | New |
| LifecycleIndicator | `DocumentPipelineRail`, `LifecycleTimeline` (documents feature) are different pipelines | Stepper not installed | New small component, three steps | New |
| ProcessingFailedView | `ErrorState` (StateViews) | Card | New view that composes `ErrorState` styles and FailureSummaryCard | New |
| FailureSummaryCard | none | Card | New | New |
| ProcessingErrorPanel | `ToastComponent` (processing-status), `ErrorState` | Toast/Message | Reuse the `ToastComponent` pattern for polling alerts | Extend/reuse |
| Workspace polling | `useDocumentStatusQuery` (fixed 5s) | n/a | Extend with backoff, hidden-tab suspension, `onError` states | Extend |
| Automatic transition | `ReviewWorkspacePage` gating | n/a | Extend (replace `ProcessingStateView` use with new shared pieces) | Extend |
| Upload success | `UploadPage` success block | Button | Extend. Use `ButtonComponent` for the two actions. | Extend |
| Design tokens | `global.css` | n/a | Add the spacing/typography tokens (CSS variables) | Extend |

Priority applied: Existing shared, then Syncfusion, then Extend, then Wrap, then New. Only ProgressSummary, LifecycleIndicator, FailureSummaryCard and ProcessingFailedView are new.

## 3. Architecture Impact Assessment
- **Feature:** processing lifecycle UI used by upload, review-workspace and (read-only consumption) the repository.
- **Modules touched:** `src/features/document-status`, `src/features/processing`, `src/hooks`, `src/models`, `src/services`, `src/styles/global.css`, `UploadPage`, `ReviewWorkspacePage`.
- **Not touched:** repository grid layout/columns/navigation (S-003R), `DocumentViewerService`, highlight/extraction rendering, review actions.
- **Routing:** none new. Failed documents use `/documents/:documentId/review` and render `ProcessingFailedView`.
- **State:** React Query only (no Redux changes). Backoff state is held in the hook.
- **Performance:** one request every 5s per open workspace; suspended while the tab is hidden; progress width transition only.

## 4. Dependency Matrix
| Task group | Depends on |
|---|---|
| A Shared components | Phase 1 models (`LifecycleState`), design tokens (A0) |
| B Failed experience | A (StatusBadge), models failure fields (B0) |
| C Workspace automation | A, B (failed view), the polling hook |
| D Upload journey | A (ProgressBar, LifecycleIndicator) |
| E Repository integration | A only. Swap in the shared components; no ownership change. |
| Server `failure*` fields (OI-1) | Optional for B and C (fallbacks) |

Order: A0 -> A -> B0 -> B -> C -> D -> E -> Verification.

## 5. Runtime Gate Mapping
| Gate | Applied at |
|---|---|
| ownership-gate | Before each group. Reject any change in the repository grid files or review actions. |
| dependency-gate | Before B (needs A) and C (needs A, B). |
| roadmap-gate | Before the group A start. |
| architecture-gate | After E: no cross-module leakage. |
| duplication-gate | After A: only one StatusBadge/ProgressBar implementation is used by the new code. |

## 6. Task Breakdown
Format: Id | Name | Module | Spec | Deps | Acceptance (spec AC) | A11y | Gates | Evidence.

**Group A - Shared Lifecycle Components**
- **T-A0** Design tokens. Add spacing 4-48px and typography (24/20/16/14/12, badge 12/600, percent 14/600) to `global.css`. Deps: none. AC: tokens exist and are used by the new components. Gates: duplication. Evidence: diff.
- **T-A1** StatusBadge (extend `LifecycleStatusBadge`). Deps: A0. AC: six states with the spec's colors; icon + text, not color alone; contrast >= 4.5:1. A11y: `aria-label="Status: <label>"`. Evidence: tests + contrast table.
- **T-A2** ProgressBar. Deps: A0. AC: 8px height, 999px radius, 100% width, 300ms ease-out, no animation on first render, 0ms with `prefers-reduced-motion`; layout bar / percentage / stage on separate lines. A11y: `role=progressbar`, `aria-valuenow/min/max`, `aria-valuetext` = "<Stage>, <n>%".
- **T-A3** ProgressSummary. Deps: A1, A2. AC: shows status, stage, progress, last updated. A11y: labelled group.
- **T-A4** LifecycleIndicator. Deps: A0. AC: Queued -> Processing -> Needs Review, current step marked; usable in a workspace and compact form. A11y: ordered list with `aria-current="step"`.
- **T-A5** Stage-to-progress mapping update in `src/models/LifecycleState.ts`: `ExtractionCompleted` is the only 100% stage, per the spec table. Deps: none. AC: unit tests for every row of the spec's lifecycle mapping table.

**Group B - Failed Processing Experience**
- **T-B0** Extend `DocumentStatusDto` with `failureReason?`, `failureCode?`, `lastUpdatedUtc`, and a failure-state mapper (the spec's mapping table, in evaluation order). AC: all five failure states map from `failureCode`/`currentStage`; unknown code gives "Background Processing Failure"; missing reason gives the default text.
- **T-B1** FailureSummaryCard. Deps: B0, A1. AC: name, status, reason, last updated.
- **T-B2** ProcessingErrorPanel. Deps: B0. AC: polling-failure alerts (silent first retry, warning after 3rd failure, alert with Refresh after exhaustion).
- **T-B3** ProcessingFailedView. Deps: B1, B2. AC: heading "Document Processing Failed"; only action is "Back To Repository"; no Retry button in Phase 2; no PDF viewer, extraction or review requests are issued. A11y: `role="alert"`, focus moves to the heading on mount.

**Group C - Workspace Automation**
- **T-C1** Polling hook upgrade (`useDocumentStatusQuery`). AC: 5000ms while Queued/Processing; backoff 5/10/20/40s (cap 60s), max 4 consecutive failures; 401/403/404 do not retry; paused when `document.hidden`, one immediate refetch and backoff reset on visibility restore.
- **T-C2** Automatic transition. AC: Processing -> ReviewRequired loads viewer and extraction data without reload; Failed renders ProcessingFailedView and starts no polling. Deps: C1, B3.
- **T-C3** Processing screen in `ReviewWorkspacePage` uses ProgressSummary + LifecycleIndicator, replacing the ad hoc bar in `ProcessingStateView`.
- **T-C4** Announcements: single polite live region announcing status/stage changes once per change; failures use an assertive alert.

**Group D - Upload Journey**
- **T-D1** Upload success view: "Document Uploaded Successfully"; name/status/stage/progress; "Go To Repository" (primary) and "Upload Another Document" (secondary, resets form and returns focus to the file picker). Use `ButtonComponent`.
- **T-D2** Lifecycle visualization (Classification, Extraction, Review Preparation) driven by backend `currentStage`.
- **T-D3** Upload page stays on success; no auto navigation to Review (already true; add regression test).

**Group E - Repository Integration (usage only)**
- **T-E1** In `LifecycleProgress` and the repository status cell, use the shared StatusBadge, ProgressBar, and the stacked bar/percentage/stage layout. No change to columns, widths, row click, or responsive layout (S-003R).
- **Guard:** a PR check that `DocumentInboxPageV2.tsx` and `DocumentGrid.tsx` have no layout/column/width diffs.

## 7. Acceptance Criteria Mapping
| Spec criteria | Tasks |
|---|---|
| AC-12.x failed state | B0-B3, C2 |
| AC-13.x progress | A2, A3, A5 |
| AC-14.x badge/indicator | A1, A4, E1 |
| AC-15.x polling/transition | C1-C4 |
| AC-16.x upload | D1-D3 |
| AC-A.x accessibility, tokens | A0-A4, B3, C4, D1 |

## 8. Testing Strategy
| Type | Coverage |
|---|---|
| Unit | stage/progress mapping (every row), failure mapper, backoff schedule, visibility logic, status->tone |
| Component | StatusBadge, ProgressBar (8px/999px/aria values, reduced motion), ProgressSummary, LifecycleIndicator, FailureSummaryCard, ProcessingFailedView, ProcessingErrorPanel |
| Integration | workspace: Queued -> Processing -> ReviewRequired transition with mocked status; Failed blocks viewer/workspace requests; polling error escalation; upload success; repository status cell |
| Accessibility | axe checks on each component; keyboard-only path through upload success and failed view; live-region text assertions |
| Responsive | render at 1200 / 768-1199 / <768 widths; assert no horizontal overflow for new components |
| Regression | the existing 34 tests must remain green; Phase 1 gating tests; no S-003R grid diff |

Tooling: vitest + Testing Library. `axe-core`/`vitest-axe` is **not installed**; adding it is a dependency decision for the user. Until then, use role/aria assertions.

## 9. Accessibility Validation Plan
- **Keyboard:** all actions reachable by Tab; Enter/Space activate buttons; visible focus ring.
- **Focus:** failed view heading takes focus on mount; "Upload Another Document" returns focus to the picker; no focus loss on automatic transition.
- **ARIA:** progressbar attributes, `aria-current="step"`, badge labels, polling alerts `role="alert"`.
- **Announcements:** polite for stage/progress changes (not on every poll tick), assertive for failure.
- **WCAG AA:** contrast >= 4.5:1 for badge text, status never by color alone, `prefers-reduced-motion` honoured.

## 10. Responsive Validation Plan
- Desktop >=1200px, tablet 768-1199px, mobile <768px.
- The progress bar stays full width with the three lines stacked; the failure card stacks vertically on mobile; the upload action buttons stack on mobile; the minimum touch target is 44px.
- Repository layout is explicitly **not validated here** (S-003R).

## 11. Evidence Collection Requirements
| Area | Evidence |
|---|---|
| Implementation | commit per group; file list; component-to-task map |
| Testing | vitest output (files/tests count), `tsc -b` clean |
| Accessibility | test list covering each a11y item; contrast values for the six badge states |
| Compliance | ownership check (no S-003R/S-004R files changed), the completion report from `IMPLEMENTATION-CHECKLIST.md` |
| Review | PR with the plan id and the task checklist ticked |

## 12. Compliance Requirements
Use `IMPLEMENTATION-CHECKLIST.md`: module/spec/roadmap/dependency verified, architecture boundary PASS, scope verified, no cross-module leakage, no duplicate functionality. Runtime enforcer results to be recorded as PASS or NOT RUN. Never edit `.agent/governance`, `.agent/runtime`, or specs.

## 13. Recommended Implementation Sequence
1. A0, A5 -> A1, A2 -> A3, A4 (and unit/component tests)
2. B0 -> B1, B2 -> B3
3. C1 -> C2, C3 -> C4
4. D1 -> D2, D3
5. E1 + the S-003R diff guard
6. Full test run, typecheck, compliance report

## 14. Risk Assessment
| Risk | Level | Mitigation |
|---|---|---|
| Server lacks `failureReason/failureCode/lastUpdatedUtc` (OI-1) | MEDIUM | spec fallbacks; confirm contract with server team |
| Dependency: three StatusBadge implementations exist | MEDIUM | consolidate only the new code path; leave others |
| Syncfusion ProgressBar styling vs 8px/999px | LOW | fall back to the existing div wrapper |
| Accessibility testing without axe | MEDIUM | explicit aria assertions; ask user about adding `vitest-axe` |
| Architecture: scope creep into repository files | MEDIUM | diff guard (E1) |
| Performance: polling | LOW | hidden-tab pause, backoff |
| Compliance: runtime enforcer not run | LOW | record NOT RUN; do not alter manifests |

## Final Result: **READY FOR IMPLEMENTATION**
