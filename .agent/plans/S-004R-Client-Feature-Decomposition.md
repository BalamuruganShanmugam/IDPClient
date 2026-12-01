# S-004R Client Feature Decomposition

**Specification:** S-004R (Client) · **Status:** APPROVED_FOR_CLIENT_IMPLEMENTATION (planning artifact, no code)
**Sources:** `openspec/architecture/review-experience/S-004R-Enterprise-Review-Experience.md` (behavior spec), `.../S-004R-Client-Architecture-Lock.md` (lock; wins on architecture)
**Constraint:** Review extends the existing workspace. Protected components (Lock Section 5) receive additive, optional-prop exceptions only, each preceded by characterization tests (P1).

Dependency legend: **RD** = Reviewer Directory API (`S-004R-DEP-001`, non-blocking, affects F10 phase 2 only). **AP** = audit paging field confirmation (Lock P7, non-blocking, client is tolerant). **DU** = `viewer.documentUrl` byte-serving confirmation (Lock P2, non-blocking, client treats as canonical).

| ID | Feature | Scope | Protected-component touch | Server dependency | WP |
|----|---------|-------|---------------------------|-------------------|----|
| F01 | Foundations | Characterization tests for protected components (P1), review fixtures/MSW handlers (P8), `reviewSession` slice skeleton, folder layout under `features/review-workspace/{api,mappers,queries,permissions,...}`, DTO and enum types | None (tests only) | none | 01 |
| F02 | API infrastructure | Review HTTP helper beside `requestJson` (bearer, correlation id, ETag capture, ProblemDetails parse), endpoint functions for the 11 endpoints, DTO-to-view-model mappers | None (`requestJson` unchanged) | none | 02 |
| F17 | Compatibility layer | Single `fieldId`-keyed field mapper (consolidates triplicated mapper), `FieldSelectionService`/selection slice prefer `fieldId`, `HighlightService` unit scaling, `DocumentViewerPanel` optional `documentUrl` (A1), `DocumentViewerService.loadDocument` optional `sourceUrl` | Additive exceptions A1, selection, highlight | DU | 03 |
| F13 | Permissions | `authSlice.permissions?`, `usePermissions`, six-permission gating helpers | `authSlice` extend | none | 04 |
| F16 | Routing | `/review/queue`, `/review/:reviewId` beside preserved legacy routes; legacy `/documents/:documentId/review` untouched | routing additive | none | 05, 06 |
| F03 | Review queue | Tabs (Needs Review, In Review, Approved, Rejected, My Reviews), server paging/sort/filter, row to workspace | none | none | 05 |
| F04 | Workspace read model | `reviewId` mode of `ReviewWorkspacePage` driven by review adapter; viewer + grid render server fields read-only; header, reason chips | extend page, grid, header (optional props) | DU | 06 |
| F05 | Workspace locking | Acquire/refresh/release lock, banner, 423 handling, unload best-effort unlock | none | none | 07 |
| F06 | Review editing | Editable `ExtractionFieldsGrid` (optional props), dirty/Modified markers, per-field validation display | extend grid | none | 08 |
| F07 | Draft save | Draft PUT with `rowVersion`, serialized saves, autosave policy, dirty guard | none | none | 08 |
| F15 | Concurrency | `rowVersion`/ETag lifecycle, 409 `state-conflict` Reload dialog, save serialization | none | none | 08, 09 |
| F08 | Approve | Approve flow with required-field/server validation (422 mapping), terminal state refetch | none | none | 09 |
| F09 | Reject | Reject flow with reason/note, terminal state refetch | none | none | 09 |
| F10 | Assignment | Phase 1: "Assign To Me", limitation message. Phase 2: picker/reassign through `ReviewerLookupProvider` abstraction (`SelfReviewerProvider` now, `ReviewerDirectoryApiProvider` later) | none | RD (phase 2 only) | 10 |
| F11 | Audit | History tab, paged timeline, filters, client-side CSV/JSON export | none | AP | 11 |
| F12 | Statistics | Stats strip on queue from `/stats` | none | none | 12 |
| F14 | Error handling | ProblemDetails mapping table, inline/Toast policy, retry with reference id; built incrementally, finalized in WP-13 | none | none | 02, 13 |
| F18 | Validation | Field-level validation display, server `errors[]` to row mapping, confidence bands | grid (optional props) | none | 08, 09 |
| F19 | Integration testing | End-to-end review workflow tests, protected-component regression sweep | none | none | 13 |
| F20 | Production readiness | Accessibility, responsive, performance, unload handling, feature flag/rollout checks, docs | none | none | 14 |

**Adjustments from the suggested list:** F16 routing is split across WP-05 (queue route) and WP-06 (workspace route); F14, F15 and F18 are cross-cutting and are built inside the packages where they first matter rather than as stand-alone packages; F13 is placed before queue because queue and workspace both gate on permissions.

**Independence:** F11, F12 and F10 phase 1 depend only on F02, F04 and F13 and can proceed in parallel once the read-only workspace exists.
