# S-004R Client Architecture Lock
## Resolution Of Client Integration Gaps And Final Client Architecture Decisions

**Specification:** S-004R (Client) · **Companion to:** `S-004R-Enterprise-Review-Experience.md` (client behavior spec) · **Server source of truth:** S-004R Master Enterprise Review Experience Specification v2.0
**Basis:** S-004R Client Gap Analysis, plus a read of `src/features/review-workspace`, `src/modules/{extraction,review,document-repository}`, `src/services`, `src/store`, `src/app/routing`.
**Precedence:** server spec > this Architecture Lock > client behavior spec. Where this document amends the client behavior spec, the amendment is listed in Section 4 and applied there.
**Note:** the path `openspec/client/review-experience/S-004R-Client-Review-Experience.md` named in the task does not exist; the client behavior spec lives in `openspec/architecture/review-experience/`.

---

# 1. Executive Summary

The existing review workspace (PDF viewer, field grid, selection, navigation, highlight) is the foundation. Review functionality extends it; nothing is replaced. The review workspace is delivered as a second data source and a second route for the existing page and components, with review-specific state isolated from the existing selection store. 

Of nine gaps, eight are resolved from the specifications. One (reviewer directory) depends on a server contract that does not exist and is accepted as a non-blocking dependency (Reviewer Directory API, backlog S-004R-DEP-001). It affects only the reviewer picker, Assign and Reassign; every other capability is unblocked.

# 2. Final Architecture Decisions

| ID | Decision | Status |
|----|----------|--------|
| D01 | Reuse and extend `ReviewWorkspacePage`, `DocumentViewerPanel`, `ExtractionFieldsGrid`, `ViewerSynchronizationService`, `DocumentNavigationService`, `HighlightOverlayLayer`. Extensions are additive and optional; default behavior of each stays identical. | LOCKED |
| D02 | The PDF viewing experience (toolbar, modules, load flow, resource URL, page navigation, focus) is not redesigned. | LOCKED |
| D03 | One viewer framework only: Syncfusion `PdfViewerComponent` as wrapped by `DocumentViewerPanel`. No second viewer, wrapper or iframe. | LOCKED |
| D04 | One extraction-field rendering path: `ExtractionFieldsGrid` (+ `ConfidenceIndicator`, `SelectedFieldInspector`). Review adds optional props; it does not copy rendering logic. | LOCKED |
| D05 | `ReviewWorkbenchPage` and `modules/review/review.validation.ts` (regex required-field inference, local drafts, local audit) are not used, imported or copied by review workflows. Required-field resolution is server-owned (S-004R 1.5/1.7). | LOCKED |
| D06 | `viewer.documentUrl` is the canonical, only document source in Review Workspace (Gap 01). | LOCKED |
| D07 | Feature code stays in `src/features/review-workspace` (extended in place). The client behavior spec's proposed new `src/features/review` module is amended: new review code is added under `src/features/review-workspace/{api,mappers,queries,permissions,queue,dialogs,audit}`; no parallel feature module is created. | LOCKED |
| D08 | A review-specific HTTP helper is added next to (not inside) `services/apiClient.requestJson`. `requestJson` is unchanged. | LOCKED |
| D09 | Review UI state (lock, draft/dirty, notes, conflicts) is isolated in a new `reviewSession` slice. The existing `reviewWorkspaceSelection` slice is reused for selection only. | LOCKED |

# 3. Specification Gaps Resolved

| Gap | Resolution | Approval |
|-----|-----------|----------|
| 01 Document URL | Section 4 (amendment A1); Section 8 | NO, RESOLVED |
| 02 Field identity | Section 7 | NO, RESOLVED |
| 03 Highlight contract | Section 8 | NO, RESOLVED |
| 04 Reviewer directory | Section 9 | YES, APPROVED (phased, non-blocking) |
| 05 Audit pagination | Section 10 | NO, RESOLVED (one non-blocking server confirmation) |
| 06 Approve/Reject response | Section 4 (A6) | NO, RESOLVED |
| 07 Routing | Section 6 | NO, RESOLVED |
| 08 Permission model | Section 11 | NO, RESOLVED |
| 09 ProblemDetails/ETag | Sections 12, 13 | NO, RESOLVED |

# 4. Required Specification Updates

Applied to `S-004R-Enterprise-Review-Experience.md`:

| # | Section | Update |
|---|---------|--------|
| A1 | 16 / 16.1 | Add normative sentence: "`viewer.documentUrl` SHALL contain the API endpoint required by the PDF Viewer to load the review document." The client loads directly from it and never derives, constructs, translates or replaces it. |
| A2 | 3 | Module location amended per D07 (extend `features/review-workspace`, no new parallel module). |
| A3 | 5 | Routes: existing routes preserved; `/review/:reviewId` is the workspace. See Section 6. |
| A4 | 9.3 | Reviewer directory approved as phased, non-blocking dependency; two-phase assignment strategy fixed. |
| A5 | 10.2 | Audit paging rules fixed per Section 10. |
| A6 | 14.3, 15.2 | Approve/Reject outcome contract fixed per below. |

**A6, Approve/Reject outcome contract (client behavior)**
- *Approve 200 `ApproveReviewResponse`:* `{reviewId, reviewStatus: Approved, approvedBy, approvedAt, summary}`. Lock: released by the server; the client calls no unlock and stops renewal timers. Refresh: invalidate workspace (new `rowVersion`), queue and stats, then render the read-only Approved view; `approvedBy`/`approvedAt`/`summary` from the response are kept in session state for that view. Navigation: stay on the workspace; offer "Back to queue" and "Next review". Audit: `ReviewApproved` and per-field `FieldModified` entries exist server-side; the History tab refetches.
- *Reject 200 `RejectReviewResponse`:* `{reviewId, reviewStatus: Rejected, rejectedBy, rejectedAt, reason, requiresReExtraction}`. Same lock, refresh and navigation rules; rejection details come from the response in session state.
- *After reload/deep link:* the workspace response carries no approver/rejection fields (server spec 2.2). Those details are read from the audit trail (`ReviewApproved`/`ReviewRejected` entry) only when the user holds `Review.Audit.Read`; otherwise the fields are omitted without an error. No client spec invents them.

# 5. Protected Component Registry

"Protected" means behavior-frozen: existing inputs produce identical output, and existing tests pass unmodified. The only permitted changes are the listed additive exceptions, each requiring characterization tests committed first.

| Component / file | Location | Status | Permitted additive exception |
|---|---|---|---|
| `DocumentViewerPanel` | `features/review-workspace/components` | PROTECTED | Optional `documentUrl?: string` prop; when present, loads from it (D06) and skips the `/content` availability check. Absent → unchanged behavior. |
| `DocumentViewerService` (`loadDocument`, `fetchDocumentContent`) | `features/review-workspace/services` | PROTECTED | Optional second parameter `sourceUrl?: string` to `loadDocument`; absent → `/api/v1/documents/{id}/file` as today. |
| `DocumentNavigationService` | same | PROTECTED | None |
| `ViewerSynchronizationService` | same | PROTECTED | None |
| `HighlightOverlayLayer` | same | PROTECTED | Only if unit scaling cannot be done in `HighlightService` (see Section 8). |
| `useDocumentContentQuery` | `queries` | PROTECTED | None |
| `DocumentViewerPage` | `modules/document-repository/pages` | PROTECTED | None |
| `ExtractionViewerPage`, `extraction.queries`, `extraction.service` | `modules/extraction` | PROTECTED | None |
| Repository document integration | `modules/document-repository/**` | PROTECTED | None |
| `services/apiClient.ts` (`requestJson`, `requestMultipart`) | `services` | PROTECTED | None (D08) |
| `reviewWorkspace.service.ts` legacy normalizer, legacy DTO types | `features/review-workspace` | PROTECTED | None; new DTOs live beside, not inside |
| `/documents/:documentId/review` route and its links | routing / repository | PROTECTED | None |
| `ReviewWorkbenchPage`, `review.validation.ts`, `ProcessingStatusPage`, `WorkflowApprovalPage` | `modules/*` | UNTOUCHED | Not modified, not reused by review (D05) |

The Syncfusion PDF Viewer configuration (resource URL env var, injected modules) is protected.

**Architecture lock: component decisions**

| Component | Decision | Justification |
|---|---|---|
| `ReviewWorkspacePage` | **EXTEND** | Hosts viewer + grid + header. Gains a `reviewId` mode that takes a view model from the review adapter; legacy mode unchanged. The 794-line page is split by composition (extract new panels as new components), not rewritten. |
| `DocumentViewerPanel` | **REUSE** (+A1 exception) | D02/D03/D06 |
| `ExtractionFieldsGrid` | **EXTEND** | Optional props: `editable`, `onValueChange`, dirty/Modified markers, row key by `fieldId`, error markers. Defaults keep read-only legacy rendering. |
| `ConfidenceIndicator` | **EXTEND** | Optional 0–1 scale input; bands per client spec 8.8. |
| `FieldSelectionService`, `reviewWorkspaceSelectionSlice` | **EXTEND** | Prefer `fieldId` when present; fallback synthetic id for legacy only; consolidate the triplicated mapper into one function. |
| `HighlightService` | **EXTEND** | Section 8. |
| `SelectedFieldInspector`, `WorkspaceHeader`, `ReviewWorkspaceLayout`, `WorkspaceSkeletons`, `WorkspaceErrorStates` | **EXTEND** | Optional review props (reason chips, lock, assignment, editor, error states). |
| `LifecycleStatusPanel`, `ClassificationSummaryPanel`, `ExtractionSummaryPanel`, `PermissionSummaryPanel` | **REUSE (legacy only)** | Not rendered in review mode: the server workspace carries no lifecycle/classification (no repository duplication). |
| `EnterpriseReviewWorkspacePage` | **REPLACE-by-removal (deferred, out of scope)** | Unreferenced duplicate. Not touched by this lock; listed as a cleanup candidate requiring its own task. |
| Review HTTP helper, ProblemDetails parser, DTOs, enum mappers | **NEW** | No equivalent exists. |
| Queue page, grid, tabs, stats strip | **NEW** | `/review/queue` is a processing monitor. |
| Lock banner/hook, draft bar/store, approve/reject dialogs, assign dialog, audit panel/export, `usePermissions` | **NEW** | No equivalent exists. |
| `authSlice` | **EXTEND** | Optional `permissions: string[]`. |

# 6. Route Strategy

| Route | Decision |
|---|---|
| `/documents/:documentId/review` | **Preserve unchanged** (legacy, protected). |
| `/review/:reviewId` (guid) | **Add**: same `ReviewWorkspacePage`, review mode. |
| `/review/:reviewId/history` | **Add**: same page, History tab (`Review.Audit.Read`). |
| `/review`, `/review/needs-review`, `/in-review`, `/approved`, `/rejected`, `/mine` | **Add**: queue. None collide with existing routes. |
| `/review/queue` (ProcessingStatusPage), `/review/workbench[/:documentId]`, `/review/approvals` | **Preserve unchanged.** React Router ranks static segments above `:reviewId`; a non-guid `:reviewId` renders the 404 state without a request. |
| `/review` index | New redirect to `/review/needs-review`. It does not alter `/review/queue`. |

Rationale: the review identity is `reviewId`; the legacy route identity is `documentId`, and the server contract has no document→review lookup (queue items carry no `documentId`). A single route would need two incompatible data contracts. Two routes over one page implementation preserve the legacy path and reuse everything.

Migration: none is performed. Retiring `/review/queue`, `/review/workbench` or redirecting the document route is a route replacement and would require approval; it is not proposed here. Navigation entries for the new queue are added alongside existing ones.

# 7. Field Identity Strategy

- The server `fieldId` (guid) is the sole field identity in review mode. Verified in the server spec: the workspace `fields[]` carries `fieldId` (1.1/2.2); draft/approve send `modifiedFields[].fieldId` (2.3/2.5); audit `fieldChanges[].fieldId` (8.1). Draft, approve and reject **responses** return summary/status only and no field array; the client therefore always keys state off the last workspace response, and refetches the workspace after approve/reject/assign.
- Rules: (1) `fieldId` is used for grid row key, selection, dirty map, error markers (422 matches `fields[<FieldName>]` → `fieldName` → `fieldId`), and audit "View in document". (2) `fieldId` is never derived from name/page/source in review mode. (3) The synthetic `buildFieldId` is retained only for the legacy page. (4) After a refetch, selection is restored by `fieldId`; if absent, selection clears (no silent reselection of another field). (5) A review-mode field lacking `fieldId` is a contract violation: the field is shown read-only and excluded from edits, and a diagnostic with `correlationId` is logged.
- No specification change or approval needed: the server guarantees `fieldId` on every extraction field (1.1) and event fields without ids receive generated ids (1.11.8).

# 8. Highlight Strategy

- **Canonical model (server 1.2):** `locationMetadata = {pageNumber, x, y, width, height}` (x,y = top-left), unit declared once by `viewer.coordinateUnit` (`points` | `normalized`). Origin is the extraction engine's; the client does not guess or flip axes beyond what that declaration states.
- **Compatibility strategy:** `HighlightService.buildHighlightDescriptor` keeps its legacy inputs (`left/top/width/height`, polygon) and gains: when `x`/`y` are present and `left`/`top` are not, `left = x`, `top = y`. It also accepts an optional unit argument (`points`|`normalized`); the review adapter supplies it from `viewer.coordinateUnit`. Descriptor gains an optional `unit` field. Legacy callers, passing nothing new, receive identical descriptors.
- **Unit scaling:** applied where the descriptor becomes pixels. If `HighlightOverlayLayer` already scales from page size, only the unit branch is added to the service; otherwise the Protected Registry exception for `HighlightOverlayLayer` applies, limited to unit conversion.
- **Migration:** the review adapter maps the new DTO to the existing view-model shape (`ReviewWorkspaceLocationMetadataDto` with `x,y,width,height`) and never produces `boundingBoxReference`, `Polygon`, `Region` or legacy `units` values. The legacy page continues to use them.
- **Backward compatibility:** legacy tests unmodified; new tests cover `x/y`, both units, null location (no highlight, page navigation if `pageNumber` known), mismatched `pageNumber` (field's `locationMetadata.pageNumber` wins for the highlight; the server guarantees equality).
- **Display tone thresholds:** the existing 90/75 tone in `getHighlightTone` is left as is for legacy; review mode uses the client spec 8.8 bands through the 0–1 `ConfidenceIndicator` input.

# 9. Assignment Strategy

Server facts: `/assign`, `/reassign` take guid reviewer ids; the target must be a tenant Reviewer (422 otherwise). The server spec defines **no reviewer-directory endpoint**; its `IReviewerRoleLookup` is internal, and platform user/role management is a listed dependency but has no contract. The existing client has no user-list service (the only identity data is the mock `authSlice` user).

Considered options: (a) existing identity service, none exists; (b) new endpoint, requires a server contract; (c) static lookup, would invent data and cannot reflect tenant Reviewers; (d) free-entry guid, no names, error-prone.

**Approved strategy: reviewer assignment supports assignment to other reviewers. The long-term solution is a Reviewer Directory API; "Assign To Me" is a temporary fallback.**

### Phase 1: until the Reviewer Directory API exists
- "Assign To Me" is permitted: the current authenticated user (`sub` guid) may self-assign.
- The reviewer picker is not available.
- Reassignment to other reviewers is disabled.
- The UI clearly states the limitation: "Reviewer directory is not available. You can assign reviews to yourself only."
- Names of already-assigned reviewers come from `assignedToName`.

### Phase 2: after the Reviewer Directory API becomes available
Fully supported: assign reviewer, reassign reviewer, reviewer search, reviewer picker, reviewer filtering, reviewer validation (server 422 still authoritative).

### Reviewer Directory dependency
- Backlog: **S-004R-DEP-001 Reviewer Directory API** (Medium).
- Purpose: reviewer lookup for assignment and reassignment workflows.
- Suggested contract: `GET /api/v1/review/reviewers` returning, per reviewer, User Id, Display Name, Email, Active Status. The actual endpoint shape may evolve; the client must not depend on the suggested shape outside the adapter.
- Accepted as **non-blocking**. Absence of reviewer lookup SHALL NOT block: Review Queue, Review Workspace, Locking, Draft Save, Approve, Reject, Audit, Statistics. It ONLY impacts: Reviewer Picker, Assign Reviewer, Reassign Reviewer.

### Implementation guidance (abstraction layer)
- Assignment is implemented through an abstraction: `ReviewerLookupProvider` `{ search(text): Promise<Reviewer[]>; isAvailable(): boolean }` plus a capability flag consumed by the Assignment Service. Reviewer is the client model `{id, displayName, email?, isActive?}`.
- Phase 1 provider: `SelfReviewerProvider` (current user only, `isAvailable() = false` for search). Phase 2 provider: `ReviewerDirectoryApiProvider` mapping the endpoint response to the client model in a single adapter.
- Assignment behavior is not hard-coded: the Assignment Dialog, Assignment Service, Review Workspace and Review Queue read capability from the provider and never reference the endpoint or its DTO.
- Switching Phase 1 to Phase 2 is a provider registration change only, with no redesign of the Review Workspace, Assignment Dialog, Assignment Services or Review Queue.

# 10. Audit Strategy

Server (2.8, 8): paged with `page`, `pageSize`, filters `eventType`, `fieldId`, order `occurredAt` **ascending**, requires `Review.Audit.Read`; response `ReviewAuditResponse` = `items[]` + paging fields. The global validation rule (2.11) bounds `pageSize` to 1–100.

Final client rules:
- **Page size:** the client always sends an explicit `pageSize`: 25 for the timeline, 100 for export. It never relies on a server default (undefined for this endpoint).
- **Sorting:** none sent; server order (ascending) is displayed. No client re-sort across pages.
- **Filtering:** `eventType`, `fieldId` only. Changing a filter resets to page 1.
- **Pagination model:** page-number pager (`page` ≥ 1).
- **Response shape:** `{items, totalCount, page, pageSize, hasMore}` following the queue pattern. The server spec names only `items[]` "and paging fields" (2.8). The mapper is tolerant: if `hasMore` is absent it is derived as `page*pageSize < totalCount`; if `totalCount` is absent, paging is "next while a full page is returned". This confirmation is recorded as a non-blocking item (Section 16, item 3); it changes no UI design.
- **Total count behavior:** displayed as "{n} events" when present; otherwise omitted.
- **Export:** unchanged (client-side across pages, 100 per page, formula-injection safe).

# 11. Permission Strategy

- **Model:** the six server permissions arrive as one `permission` claim each (server 10.1). The client reads them from the access token and stores `permissions: string[]` in `authSlice` (optional field).
- **Backward compatibility:** the current role-based `MockUser.role` and every existing guard stay unchanged. `permissions` is absent for legacy flows; only review routes and controls evaluate it. A missing/empty permission set means no access to review routes (403 page), never an implicit grant.
- **Transition:** the mock/dev login supplies all six permissions, mirroring the server placeholder authentication (server 10.1, "Phase 1 identity"), with a way to narrow them for testing. When platform auth exists, permissions are read from the real token; no review code changes.
- **Client changes:** `permissions` in `authSlice`; `usePermissions()`; a `RequirePermission` route guard used only on review routes; derived capabilities per behavior spec Section 6. The user id (`sub`) is exposed as a guid for `me`.
- **Server assumptions:** tokens carry `permission` and `sub` and `tenant_id` claims; the server is authoritative and enforces tenant isolation; the legacy `canReview/canApprove/canReject` booleans are not used in review mode.
- **Bearer token:** review requests attach the bearer token via the review HTTP helper. The existing `requestJson` attaches none and is not modified; the helper reads the token from the same source the auth layer provides. Prerequisite P3.

# 12. Concurrency Strategy

- `rowVersion` (workspace body `review.rowVersion`) is canonical for the client. Draft/approve/reject/assign/reassign send it in the body; `If-Match` is never sent (server 4.1.1).
- `ETag` is the same value in a response header. Browsers expose it to cross-origin scripts only if the server sends `Access-Control-Expose-Headers: ETag`. Therefore the client **treats the body as primary** and uses the header only as a cross-check (mismatch → log diagnostic, trust the body). Draft returns `rowVersion` in the body, so no header dependency exists. This closes the CORS risk without a server change.
- After approve/reject/assign/reassign/lock the response has no `rowVersion`; the client refetches the workspace.
- 409 `state-conflict`: terminal `currentStatus` → read-only banner; otherwise reload dialog as in behavior spec Section 22 (keep non-conflicting dirty edits, no auto-retry). Saves are serialized; each uses the latest `rowVersion`. The `correlationId` is reused on retry of the same logical action and renewed for a new action.
- Lock/unlock are not `rowVersion`-governed.

# 13. ProblemDetails Strategy

- New helper `reviewHttp` (D08) returns `{status, body, headers}` and, for `application/problem+json`, a typed `ProblemDetails` error (`status`, `type` suffix, `detail`, `errors[]`, `lockedBy`, `expiresAt`, `currentStatus`, `correlationId`). Non-problem failures (network, timeout, non-JSON 5xx) produce a synthetic problem with `status` 0 or the HTTP status.
- Mapping is by status first, then `type` suffix, per behavior spec Sections 17 and 21.4. 403 (assignment/permission) and 423 (lock) are never conflated. `detail` is shown to the user; `correlationId` is shown in a "details" disclosure and attached to client logs. No stack traces or raw bodies are shown.
- 401 → session-expired flow, after preserving dirty edits in memory.
- Legacy `requestJson` error handling is untouched.

# 14. Implementation Preconditions

| # | Precondition | Type |
|---|---|---|
| P1 | Characterization tests committed for protected viewer components (`DocumentViewerPanel`, `HighlightService`, selection services, `ExtractionFieldsGrid` read-only rendering) before any additive exception is applied. | Mandatory, first |
| P2 | Server confirms `viewer.documentUrl` returns the PDF bytes (or a stream) for authenticated GET. The client treats it as canonical regardless (D06); `/content` today also serves metadata JSON in the legacy flow, and review mode must not call it for availability. | Server confirmation (non-blocking for design) |
| P3 | Review HTTP helper obtains the bearer token from the auth layer; the mock auth supplies `sub`, `tenant_id` and the six permissions. | Client |
| P4 | `authSlice` `permissions` field and `usePermissions` available. | Client |
| P5 | Server CORS exposes `Content-Disposition` is not needed; `ETag` exposure is optional (Section 12). | None |
| P6 | Reviewer directory decision (Section 16). Blocks assignment only. | **Approval** |
| P7 | Audit response paging fields confirmed (Section 16 item 3). | Server confirmation (non-blocking) |
| P8 | Test fixtures/MSW handlers matching server spec Section 2 DTOs. | Client |

# 15. Risks

| Risk | Severity | Mitigation |
|---|---|---|
| Additive edits to protected components regress viewer behavior | High | P1 characterization tests; exceptions listed and minimal; default paths unchanged |
| Two data contracts (legacy and review) coexist in one page | Medium | Adapter produces the same view-model shape; mode chosen by route; legacy code not edited |
| `documentUrl` not byte-serving or relative path/base mismatch | Medium | P2; resolve relative URLs only against the configured API base (existing `buildApiUrl`), which is path resolution, not URL construction |
| Silent highlight failure (`x/y` vs `left/top`) | High | Section 8 mapping + tests, explicit "Highlight not available" state retained |
| Confidence scale/threshold mismatch (0–100 vs 0–1) | Medium | One conversion point in the mapper/indicator; tests |
| Dead/duplicate code (`EnterpriseReviewWorkspacePage`, mock workbench) copied by mistake | Medium | D05; documented non-use |
| Permission model incomplete until real auth | Low | Mock mirrors the server placeholder; no implicit grants |
| Audit response shape differs from assumption | Low | Tolerant mapper; P7 |
| Unload unlock unreliable | Low | Lock expiry is server-side; best-effort `keepalive` unlock |

# 16. Approval Required Items

| # | Issue | Decision | Impact |
|---|-------|----------|--------|
| 1 | Reviewer directory | **APPROVED**: phased strategy (Section 9); dependency S-004R-DEP-001 accepted as non-blocking | Reviewer Picker, Assign Reviewer, Reassign Reviewer only |
| 2 | None | Route preservation, `documentUrl`, field identity, highlight, permissions, concurrency and ProblemDetails resolved | NO |
| 3 | Audit response paging field names not explicit in server spec | Confirm `{items,totalCount,page,pageSize,hasMore}`; client tolerant meanwhile | NO (confirmation only) |

# 17. Final Recommendation

Proceed with **OPTION A, extend the existing viewer**: reuse and additively extend the existing workspace page and viewer components, add `/review/:reviewId` and queue routes beside the preserved legacy routes, isolate review state, and add new components only where nothing exists. All client architecture decisions are locked. Client implementation can start with preconditions P1, P3, P4 and P8. No client capability waits on a decision.

## Final Status

**APPROVED_FOR_CLIENT_IMPLEMENTATION**

All client architecture decisions are locked. The Reviewer Directory API (S-004R-DEP-001) is an accepted non-blocking dependency; Queue, workspace, locking, draft, approve, reject, audit, statistics and the PDF viewer integration proceed now, and assignment ships in Phase 1 (Assign To Me) behind the abstraction layer.
