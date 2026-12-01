# S-004R Enterprise Review Experience — Client Specification
## Human Validation Center — Web Review Experience

**Specification ID:** S-004R (Client)
**Aligned To:** S-004R Master Enterprise Review Experience Specification v2.0 (Server)
**Status:** Active
**Audience:** Frontend, QA, Accessibility, Security

---

# Normative References And Ownership

The server specification (S-004R v2.0) owns: ReviewStatus, FieldValidationStatus, ReviewReason, API DTOs, workflow state machine, locking rules, audit contracts, authorization permissions, required-field rules and ProblemDetails. If this document and the server specification conflict, the server specification wins.

This client specification owns: UX flows, navigation, routing, layout, interaction patterns, client state, accessibility, responsiveness, validation experience, viewer integration and test strategy.

Section 21 restates every server contract the client consumes, so this document is sufficient as the implementation guide. Server-side facts that the client must not reinterpret are marked **(server-owned)**.

Controls: Syncfusion EJ2 React controls are used first (Grid, Tabs, DropDownList, MultiSelect, TextBox, TextArea, Dialog, Toast, Message, Badge, Skeleton, Splitter, DateRangePicker, Button, Tooltip, PDF Viewer). Custom components are used only where no EJ2 control exists.

---

# Server-To-Client Gap Analysis

Performed before the specification update. Baseline: existing client spec (commit 8a02e71) and the implemented `src/features/review-workspace`.

| # | Gap | Existing Client Behavior | Required Server Behavior | Specification Update | UI Impact | API Impact | Testing Impact |
|---|-----|--------------------------|--------------------------|----------------------|-----------|------------|----------------|
| G1 | Endpoint family | Workspace loaded from document-centric `review-workspace` route (`DocumentReviewWorkspaceDto`: document, lifecycle, classificationSummary, viewerContext, permissions) | `GET /api/v1/reviews/{reviewId}/workspace` returning `review`, `summary`, `viewer`, `fields` (2.2) | Section 21.2 and 8 replace the document-centric DTO; lifecycle/classification panels are removed (no repository duplication) | Remove lifecycle and classification panels; add review header, lock, reasons | Single read call keyed by `reviewId`, not `documentId` | Contract tests on new DTO; remove old-DTO tests |
| G2 | Field identity | Field keyed by `fieldName` | `fieldId` (guid) is the stable key and the only key accepted by draft/approve | Sections 8.5, 13, 21 key all field state by `fieldId` | Grid row key, selection, dirty map use `fieldId` | `modifiedFields[].fieldId` | Unit tests for dirty map |
| G3 | Bounding region | `boundingBoxReference` plus `locationMetadata` variants (`Polygon`, `Region`, `Percent`/`Pixels`/`Normalized` units, optional fields) | `locationMetadata` is the sole region: `{pageNumber,x,y,width,height}` or null; `boundingBoxReference` deprecated and must not be read or sent | Section 16 uses only `locationMetadata` and `viewer.coordinateUnit` (`points`\|`normalized`) | Highlight layer draws one rectangle | None sent unless re-drawn region | Remove polygon/units tests; add null-location tests |
| G4 | Validation status values | Client union includes `Validated, PendingReview, NeedsReview, Valid, Warning, Error, Missing` | Exactly `Validated, NeedsReview, Missing, Modified` | Section 8.6 and 21.5 | Status badge set reduced to 4; `Modified` added | Enum mapping strict | Enum mapping tests; unknown value handled (Section 17) |
| G5 | ReviewStatus | Mixed with lifecycle `Processing/Needs Review/Completed/Failed` | `NeedsReview, InReview, Approved, Rejected` only; independent of field status | Section 7 and 21.5 | Tab/status badges use server values | `status` query values | Enum tests |
| G6 | Review reasons | Single reason text | `reviewReason` (primary) + `reasons[]` (all), 5 enum values | Sections 7.6, 8.4 | Reason chip + list; reason filter | `reason` repeatable filter | Rendering and filter tests |
| G7 | Concurrency | No `rowVersion`, no ETag | `rowVersion` returned in workspace and draft; sent in body for draft/approve/reject/assign/reassign; mismatch is 409; `If-Match` is NOT used | Section 22 | Conflict banner and reload flow | Body field `rowVersion`; read `ETag` header equal to `rowVersion` | Concurrency tests |
| G8 | Locking | Spec only described flow; no lock DTO | `POST /lock` (200 `ReviewLockResponse`), `POST /unlock` (204), 423 with `lockedBy`,`expiresAt`; lock in `review.lock` with `isOwnedByCaller` | Section 12 | Lock banner, read-only mode, expiry warning | Lock/unlock calls; renewal by repeat `/lock` or any draft save | Locking tests |
| G9 | Assignment 403 vs 423 | Not distinguished | Assignment-ownership violation is 403, never 423; 423 only for an unexpired lock held by another or a write without lock ownership | Sections 12.7, 17 | Different messages for 403 and 423 | Status mapping | Error mapping tests |
| G10 | Draft | Not specified beyond resume | `POST /draft` partial `modifiedFields`, `notes` (≤2000), `rowVersion`, `correlationId`; response summary + new rowVersion; reverting to original value un-modifies the field | Section 13 | Save button, dirty tracking, revert | Request/response DTOs | Draft tests |
| G11 | Approve gating | Client-side only | Server evaluates required fields (422 with `errors[]`); client cannot know the required designation | Section 14: client pre-checks only what it can see (unresolved status) and always defers to 422 | Approve button state and 422 field-error mapping | `errors[].field` format `fields[<FieldName>]` | Approval tests |
| G12 | Reject | Free text | `reason` (1–100) and `notes` (1–2000) required, `requiresReExtraction` bool | Section 15 | Reject dialog fields | RejectReviewRequest | Reject tests |
| G13 | Assign/reassign | Absent | `/assign`, `/reassign`, `Review.Assign`; locked reassign requires `Review.Manage` | Section 9 | Assignment modal | DTOs | Assignment tests |
| G14 | Audit | Future-only History tab | `GET /audit` paged, filter `eventType`,`fieldId`, ascending; `Review.Audit.Read` | Section 10 (in scope now) | History tab with timeline | Query/DTO | Audit tests |
| G15 | Stats | Absent | `GET /reviews/stats` | Sections 7.9, 11 | Tab badges and reason counts | DTO | Stats tests |
| G16 | Queue columns | Included Locked By in grid; sample used non-enum reasons ("Missing Fields", "Validation In Progress") | Item fields: `reviewId, documentName, reviewReason, issueCount, confidence, reviewStatus, updatedAt`, optional `assignedTo/assignedToName/lockedBy` | Section 7.4; samples corrected to enum labels | Column set fixed | Paging DTO `items,totalCount,page,pageSize,hasMore` | Grid tests |
| G17 | Queue search targets | Name, Id, Reference, Customer, Claim Number | `search` = document name contains, max 200 | Section 7.7 limits search to document name | Placeholder text, max length | `search` | Search tests |
| G18 | Permissions | `canReview/canApprove/canReject` booleans in workspace | Six permission claims; approve/reject covered by `Review.Work`; no permission object in workspace | Section 6 | Capability derived from token permissions + lock state | None | Permission tests |
| G19 | Errors | Generic message | RFC 9457 ProblemDetails with `type`, `errors[]`, `lockedBy`, `expiresAt`, `currentStatus`, `correlationId` | Section 17 | Per-status behavior | Parser | Error tests |
| G20 | Confidence | Colour bands 95–100/80–94/0–79 on percent | `confidence` 0–1 | Section 8.8 converts to percent (×100) before banding | Same visuals | none | Unit tests |
| G21 | Audit export | Absent | Export CSV/JSON is a server capability, but no export endpoint is defined | Section 10.5: export is built client-side from the audit endpoint pages | Export button | Reuse `GET /audit` | Export tests |
| G22 | Reviewer directory | Absent | `reviewerId` must be a tenant guid with Reviewer role (422 otherwise); no directory endpoint is defined | Section 9.3: phased strategy behind lookup provider abstraction; dependency S-004R-DEP-001; 422 surfaced inline | Picker | none new | Assignment tests |

All 22 gaps are closed by the sections referenced above.

---

# 1. Executive Summary

The Review module is the Human Validation Center. Reviewers work four queues (Needs Review, In Review, Approved, Rejected, plus My Reviews), open a review in a workspace that combines a Syncfusion PDF Viewer with an editable extracted-field list, and then save a draft, approve or reject. The client consumes eleven endpoints (Section 21). The server owns all workflow, locking, validation and audit rules; the client renders state, prevents obviously invalid actions, and always defers to server responses.

Non-goals (V1): collaboration, comments, mentions, chat, real-time sync, escalation, manual priority, SLA tiers.
The module must not duplicate Repository functionality: no schema, processing stage, progress, source or storage metadata appears in Review UI.

# 2. User Personas

| Persona | Permissions | Goals |
|---------|-------------|-------|
| Reviewer | `Review.Read`, `Review.Work` | Work assigned/unassigned reviews: edit fields, save draft, approve, reject |
| Review Manager | Reviewer + `Review.Assign`, `Review.Manage` | Assign/reassign, work reviews assigned to others, reassign locked reviews |
| Supervisor (unlock) | `Review.Read` + `Review.ForceUnlock` (typically with Manage) | Release a stale lock held by someone else |
| Auditor | `Review.Read`, `Review.Audit.Read` | Inspect audit timeline and export |
| Read-only Viewer | `Review.Read` | See queues and read-only workspace |

# 3. Client Architecture

Feature code lives in the existing `src/features/review-workspace` module, extended in place (see S-004R-Client-Architecture-Lock.md, D07). The tree below shows the new sub-areas added within it; the existing viewer, grid, selection and highlight components are reused and are not moved or rewritten.

```text
review/
  routes/            route definitions and guards
  pages/             ReviewQueuePage, ReviewWorkspacePage
  components/        queue/, workspace/, viewer/, dialogs/, audit/
  services/          reviewApi (HTTP), problemDetails parser, viewer sync service
  mappers/           DTO -> view model, enum mappers
  queries/           TanStack Query hooks (reads, mutations)
  store/             UI state slices (selection, dirty map, viewer, lock timers)
  permissions/       usePermissions()
  types/             DTOs mirroring Section 21
```

Layering: components -> hooks (queries/store) -> services -> HTTP. Components never call `fetch`. A single `reviewApi` module issues all requests, attaches bearer token, parses `application/problem+json`, and captures the `ETag` response header.

Rules:
- Server data lives in the query cache; UI-only state lives in the store (Section 20).
- DTO types are generated/handwritten from Section 21 only; deprecated fields (`boundingBoxReference`, `metadata.*`) are not typed.
- Dates are ISO 8601 UTC and rendered in the user's locale; relative times ("2 minutes ago") use `updatedAt`.

# 4. Navigation

- Primary navigation entry: **Review** (visible with `Review.Read`).
- Landing header: "Review" with subtitle "Validate extracted information before approval".
- Queue tabs (Syncfusion Tabs): **Needs Review, In Review, Approved, Rejected, My Reviews**. Each tab shows a count badge: Needs Review, In Review, Approved, Rejected from `byStatus`; My Reviews has no badge (stats has no per-user count).
- Default tab: Needs Review on every page load.
- Workspace breadcrumb: Review > {tab label} > {documentName}. Back returns to the originating tab, retaining filters, sort and page (Section 5).

# 5. Routing

| Route | View | Guard |
|-------|------|-------|
| `/review` | Redirect to `/review/needs-review` | `Review.Read` |
| `/review/needs-review` | Queue, `status=NeedsReview` | `Review.Read` |
| `/review/in-review` | Queue, `status=InReview` | `Review.Read` |
| `/review/approved` | Queue, `status=Approved` | `Review.Read` |
| `/review/rejected` | Queue, `status=Rejected` | `Review.Read` |
| `/review/mine` | Queue, `assignedTo=me` | `Review.Read` |
| `/review/:reviewId` | Workspace | `Review.Read` |
| `/review/:reviewId/history` | Workspace with History tab active | `Review.Audit.Read` |

Existing routes `/documents/:documentId/review`, `/review/queue`, `/review/workbench[/:documentId]` and `/review/approvals` are preserved unchanged (Architecture Lock Section 6).

Query-string state on queue routes: `page, pageSize, reason (repeatable), search, updatedFrom, updatedTo, sortBy, sortDirection`. Invalid values are dropped to defaults before the request (the server would return 400). A route guard without the permission shows the 403 page (Section 17). `:reviewId` must be a guid; otherwise show the 404 state without a request.

Row click navigation: Needs Review opens the workspace and starts acquisition (12.1); In Review resumes (12.1); Approved opens read-only workspace; Rejected opens rejection-details workspace.

# 6. Authorization Model

Permissions come from the `permission` claim of the access token, one claim per value. The client uses them only to show/hide/disable; the server enforces and its response is authoritative.

| Permission | Visible | Hidden | Disabled | Message when blocked |
|------------|---------|--------|----------|----------------------|
| `Review.Read` | Review nav, queues, stats badges, read-only workspace | Entire Review module without it | — | 403 page: "You do not have permission to view reviews." |
| `Review.Work` | Lock acquisition, Save Draft, Approve, Reject, Unlock (own), field editing | Action footer buttons are hidden for Read-only users | Editing and actions disabled when lock not owned or review terminal | Tooltip: "You need Review Work permission to edit this review." |
| `Review.Assign` | Assign / Reassign buttons and modal | Assign controls | — | Tooltip: "You need Review Assign permission." |
| `Review.Manage` | Work reviews assigned to others; reassign when locked | Manager override notice | Reassign of a locked review disabled without it | "Only a manager can reassign a review that is currently locked." |
| `Review.ForceUnlock` | "Force Unlock" action on another user's lock | Force Unlock | — | — |
| `Review.Audit.Read` | History tab, audit export | History tab | — | "You do not have permission to view the audit trail." |

Derived capabilities (client computation, advisory):
- `canWork = has(Review.Work) && reviewStatus in {NeedsReview, InReview} && (assignedTo == null || assignedTo == me || has(Review.Manage))`.
- `canEdit = canWork && lock.isOwnedByCaller == true && lock not expired`.
- `canAssign = has(Review.Assign) && reviewStatus in {NeedsReview, InReview}`.
- `canForceUnlock = has(Review.ForceUnlock) && lock != null && !lock.isOwnedByCaller`.
- `canViewAudit = has(Review.Audit.Read)`.

`me` is the `sub` claim guid. Tenant comes from the token; the client never sends it.

# 7. Review Queue Experience

Source: `GET /api/v1/reviews` and `GET /api/v1/reviews/stats`. The queue grid is a Syncfusion Grid with server-side paging, sorting and filtering (remote data; the grid issues no client-side paging).

## 7.1 Views

| View | Request |
|------|---------|
| Needs Review | `status=NeedsReview` |
| In Review | `status=InReview` |
| Approved | `status=Approved` |
| Rejected | `status=Rejected` |
| My Reviews | `assignedTo=me` (no status filter) |

## 7.2 Columns (all views)

| Column | Source | Rendering |
|--------|--------|-----------|
| Document | `documentName` | Text, link to workspace |
| Review Reason | `reviewReason` | Reason chip (7.6) |
| Issues | `issueCount` | "N Issues" ("0 Issues", "1 Issue") |
| Confidence | `confidence` (0–1) | Percent with confidence band (8.8) |
| Status | `reviewStatus` | Status indicator (7.5) |
| Updated | `updatedAt` | Relative time; absolute in tooltip |
| Assigned To | `assignedToName` (optional) | Name or "Unassigned"; assignment indicator (7.4) |
| Locked By | `lockedBy` (optional) | Lock icon (7.3) |

The column "Review Reason" header reads "Review Result" on Approved and Rejected tabs and still renders the `reviewReason` value. Not displayed: schema, processing stage/progress, source, repository metadata, lifecycle, extracted values.

## 7.3 Locked Indicators
When `lockedBy` is present show a lock icon with tooltip "Being edited by {assignee name or 'another reviewer'}". The queue DTO carries `lockedBy` only (a guid); no name is available, so the tooltip reads "Currently locked". The server omits expired locks.

## 7.4 Assignment Indicators
`assignedToName` present: person icon + name; `assignedTo == me`: highlighted "You". Absent: "Unassigned" muted text.

## 7.5 Status Indicators
Syncfusion Badge with text and icon (never colour alone): NeedsReview (warning), InReview (info), Approved (success), Rejected (danger).

## 7.6 Reason Indicators
Chip with label mapping: LowConfidence "Low Confidence"; MissingRequiredField "Missing Required Field"; ValidationError "Validation Error"; ClassificationUncertain "Classification Uncertain"; ManualReviewRequired "Manual Review Required". Reason filter is a Syncfusion MultiSelect of these five values; selected values are sent as repeated `reason` parameters.

## 7.7 Search
Text box above the grid, placeholder "Search by document name", max length 200 (matches server limit), debounced 400 ms, resets to page 1. Sent as `search`. Empty string is omitted.

## 7.8 Filtering, Sorting, Pagination
- Filters: reason (multi), updated date range (Syncfusion DateRangePicker → `updatedFrom`/`updatedTo`; `from` after `to` is blocked client-side because the server returns 400), assigned-to (Assigned to me toggle → `assignedTo=me`). Status is fixed by the tab.
- Sorting: sortable columns Document (`documentName`), Issues (`issueCount`), Confidence (`confidence`), Updated (`updatedAt`). A "Priority" sort option (`sortBy=priority`) is offered in a sort dropdown for Needs Review and In Review. With no user sort, omit `sortBy` so the server default ordering applies (server-owned). `sortDirection` is `asc|desc`.
- Pagination: Syncfusion Pager, `page` ≥ 1, `pageSize` options 10, 25, 50, 100 (default 10). Total from `totalCount`; "next" availability from `hasMore`.
- Changing any filter/search/sort/tab resets `page` to 1.

## 7.9 Statistics Badges
`GET /reviews/stats` response `byStatus` drives tab count badges; `byReason` drives counts next to reason filter options (a review counts under every reason it has, so reason counts can exceed total); `averageReviewDurationSeconds` (nullable) and `oldestNeedsReviewAt` (nullable) are shown in a summary strip above the grid ("Oldest waiting: {relative time}", "Average review time: {mm:ss}"; omitted when null). Stats refetch on tab change, after any successful mutation, and every 60 seconds while the page is visible. A stats failure never blocks the grid; badges show "–".

## 7.10 Empty, Loading, Error States
| State | Behavior |
|-------|----------|
| Loading | Grid skeleton rows (Syncfusion Skeleton), `aria-busy=true` |
| Empty (no filters) | Needs Review: "No reviews need attention."; In Review: "No reviews in progress."; Approved: "No approved reviews."; Rejected: "No rejected reviews."; My Reviews: "No reviews assigned to you." |
| Empty (filters active) | "No reviews match your filters." with "Clear filters" button |
| Error | Inline Message with ProblemDetails `title`/`detail`, correlationId, and Retry. 400 resets invalid params to defaults and shows the message; 401/403 follow Section 17 |

# 8. Review Workspace Experience

Source: `GET /api/v1/reviews/{reviewId}/workspace` (read-only call: it does not lock or start the review). One call renders the full page.

## 8.1 Layout
Header; below it a Syncfusion Splitter: Document Viewer (70%) and Validation Panel (30%) on desktop; footer Decision Actions. Details in Section 19.

## 8.2 Review Header
Document name (`review.documentName`), document type (`review.documentType`), ReviewStatus badge, primary reason chip, overall confidence (`summary.overallConfidence`), assigned reviewer (`assignedToName` or "Unassigned"), lock status (8.5), last updated (`updatedAt`).

## 8.3 Document Metadata And Summary Panel
Document metadata shown is limited to `documentName`, `documentType`, `createdAt`, `updatedAt` (no repository metadata). Summary card from `summary`: Total Fields, Validated, Needs Review, Missing, Modified, Issue Count, Overall Confidence (percent). `totalFields = validated + needsReview + missing + modified`.

## 8.4 Issue Summary And Review Reasons
Issue Summary: `issueCount` (= needsReview + missing), with the Needs Review and Missing counts listed. Review Reasons: `reasons[]` list with the primary `reviewReason` marked "Primary". All server-returned reasons are shown.

## 8.5 Assignment And Lock Information
Assignment: assignee name or "Unassigned". Lock: if `lock` is null "Not locked"; if `lock.isOwnedByCaller` "Locked by you until {expiresAt}"; otherwise "Locked by {lockedByName} until {expiresAt}". An `expiresAt` in the past is treated as no lock.

## 8.6 Field List
Syncfusion Grid (inline, one row per field, row key `fieldId`). Columns: Field Name, Value (editable when permitted), Confidence, Status, Source. Sort fixed to server order. Filter chips: All, Needs Review, Missing, Modified, Validated. Status values are exactly `Validated, NeedsReview, Missing, Modified`.

Indicators per row:
- **Validation:** status badge with icon (✓ Validated, ⚠ Needs Review, ✕ Missing, ✎ Modified).
- **Confidence:** percent + band (8.8). A `Missing` field with `confidence 0` shows "—" rather than 0%.
- **Modified:** Edited badge and tooltip "Original: {original value}". Original value is held from the first workspace load of the session (the server does not return it in the workspace); after a reload of a resumed draft the original is unavailable, so the tooltip reads "Edited in this review" and the full before/after is available in History.
- **Missing:** `fieldValue` null shows "No value" in muted italics.
- **Needs Review:** row has a warning marker.

## 8.7 Notes
A Syncfusion TextArea (max 2000, with counter) bound to `review.notes`. Notes are saved with Save Draft, and sent with Approve (optional) and Reject (required, in the dialog).

## 8.8 Confidence Visualization
Convert `confidence` to percent (×100, rounded). 95–100 green, 80–94 yellow, 0–79 red. Always accompanied by the numeric value and an icon.

## 8.9 Read-Only Workspaces
- **Approved:** viewer, fields, summary, notes read-only; shows reviewed-by/at only if known. The workspace response has no `approvedBy`/`approvedAt`, so those come from the audit trail (`ReviewApproved` entry) when `Review.Audit.Read` is held; otherwise they are omitted. Edit, Save Draft, Approve, Reject disabled.
- **Rejected:** same read-only rule; rejection reason, notes, `requiresReExtraction` come from the `ReviewRejected` audit entry's details when permitted; otherwise "Rejection details require audit access". (Server does not return them in the workspace.)
- **Locked by another / no work permission:** read-only with banner (12.5).

## 8.10 Draft Resume
Opening an InReview review shows fields already overlaid with draft values (`validationStatus=Modified`, `source=Reviewer`) and the saved notes; the client performs no merge.

## 8.11 Workspace Load States
Skeleton for header, viewer, and panel while loading. 404 → "Review not found" (also used for other-tenant ids). Workspace reload preserves the selected `fieldId` when it still exists.

# 9. Assignment Experience

## 9.1 Entry Points
"Assign" (unassigned) or "Reassign" (assigned) in the workspace header menu and as a row action in queues. Visible only with `Review.Assign` and when status is NeedsReview or InReview. Terminal reviews hide the action.

## 9.2 Assignment Modal (Syncfusion Dialog)
Fields: Reviewer (required), Reason (reassign only, required, text), Notes (optional). Buttons: Cancel, Assign / Reassign.
Request (assign): `{reviewerId, notes, rowVersion, correlationId}`. Request (reassign): `{toReviewerId, reason, notes, rowVersion, correlationId}`. `rowVersion` is the latest known value from the workspace; from a queue row (no rowVersion available) the client first loads the workspace.

## 9.3 Reviewer Selection
Approved strategy (Architecture Lock Section 9): all reviewer lookup goes through a `ReviewerLookupProvider` abstraction (`search(text)`, `isAvailable()`), returning `{id: guid, displayName, email?, isActive?}`. Assignment behavior is never hard-coded.

- **Phase 1 (until the Reviewer Directory API exists, backlog S-004R-DEP-001):** "Assign To Me" is permitted (caller's `sub` guid). The reviewer picker is not available, reassignment to other reviewers is disabled, and the UI states: "Reviewer directory is not available. You can assign reviews to yourself only."
- **Phase 2 (after the API exists):** assign, reassign, reviewer search, picker (Syncfusion DropDownList with filtering), reviewer filtering and validation are fully supported by registering the directory provider, with no redesign of Workspace, Assignment Dialog, Assignment Service or Queue.
- The server validates the target (tenant member with Reviewer role) and returns 422 otherwise; the client shows the 422 message beside the selector.
- The dependency is non-blocking: it affects only Reviewer Picker, Assign Reviewer and Reassign Reviewer.

## 9.4 Permission Handling And Manager Override
- Without `Review.Assign`: controls hidden.
- Reassigning a review with an active lock requires `Review.Manage`: without it, the Reassign button is disabled with the message in Section 6. With it, the modal shows a warning: "This review is locked by {name}. Reassigning will release the lock; the draft is kept for the new assignee." Confirmation required.
- Assignment ownership: if the review is assigned to another reviewer and the caller lacks `Review.Manage`, work actions are disabled with "Assigned to {name}". Callers with `Review.Manage` see "Manager override" in the header when working another's review.

## 9.5 Outcomes
Success: Toast "Review assigned to {name}" / "Review reassigned to {name}"; refetch workspace (new `rowVersion`), queue and stats. Assignment does not change ReviewStatus and does not start the review.
Errors: 409 (terminal state or rowVersion mismatch) → Section 22 reload flow; 422 → inline; 403/404 → Section 17.

## 9.6 Ownership Indicators
Header and grid show assignee; "You" highlight for the caller; "Unassigned" otherwise.

# 10. Audit Experience

Source: `GET /api/v1/reviews/{reviewId}/audit`. Requires `Review.Audit.Read`; the History tab in the validation panel is hidden without it. (v1 client spec marked History as future; it is in scope now.)

## 10.1 Timeline
Vertical timeline (Syncfusion Timeline) ordered by `occurredAt` ascending (server order). Entry: event type label, actor name and role, timestamp, summary line. Event types shown: ReviewCreated, ReviewAssigned, ReviewReassigned, ReviewStarted, ReviewLocked (renewals flagged "renewed"), ReviewUnlocked (flags "forced"/"expired"), ReviewDraftSaved, FieldModified, ReviewApproved, ReviewRejected.

## 10.2 Filtering And Pagination
Filters: Event Type (DropDownList over the ten types → `eventType`), Field (DropDownList of workspace fields → `fieldId`). Pager with `page`, `pageSize` (always explicit: 25 for the timeline, 100 for export; server order ascending, no client sort; tolerant of absent `hasMore`/`totalCount`, see Architecture Lock Section 10). Changing a filter resets to page 1.

## 10.3 Field Change Visualization
Entries with `fieldChanges[]` expand to rows: Field name, Before → After for `fieldValue`, `validationStatus` and `locationMetadata` (page and rectangle shown as text, e.g. "Page 1 (120.5, 88.0, 140×18)"). Status changes are shown with the same status badges. `changes` (e.g. `reviewStatus before → after`) are shown as "Status: InReview → Approved".

## 10.4 Before/After View
A "Compare" toggle on a FieldModified entry opens a two-column Before/After view of the field. "View in document" selects the field and highlights `after.locationMetadata` (or before if after is null).

## 10.5 Export
Export CSV and JSON buttons (visible with `Review.Audit.Read`). The server defines no export endpoint, so the client exports by fetching every audit page (`pageSize=100`) and generating the file in the browser, showing a progress dialog and a cancel option. Failure on any page aborts the export with the ProblemDetails message. File name `review-{reviewId}-audit.{csv|json}`. JSON is the raw `items`; CSV columns: auditId, eventType, occurredAt, actorId, actorName, actorRole, fieldId, fieldName, beforeValue, afterValue, beforeStatus, afterStatus, correlationId. Cells beginning with `= + - @` are prefixed with `'` to prevent spreadsheet formula injection.

## 10.6 States
Loading skeleton; empty "No audit events."; 403 → tab hidden/"You do not have permission to view the audit trail."; error with retry.

# 11. Statistics Experience

Source: `GET /api/v1/reviews/stats` (`Review.Read`).

| Response field | UI |
|----------------|----|
| `byStatus.NeedsReview/InReview/Approved/Rejected` | Count badge on each queue tab |
| `byReason.*` | Count beside each option in the reason filter; a review counts under every reason it has |
| `averageReviewDurationSeconds` (nullable) | "Average review time" in summary strip (mm:ss, or h:mm:ss over 1 hour); hidden when null |
| `oldestNeedsReviewAt` (nullable) | "Oldest waiting" relative time; hidden when null |

Refresh: on mount, on tab change, after every successful mutation, every 60 s while the document is visible. Failure: badges show "–", a non-blocking Toast is shown once per failure streak, grid unaffected. Counts above 999 render as "999+" with the exact value in the tooltip.

# 12. Review Locking UX

Source: `POST /reviews/{reviewId}/lock`, `POST /reviews/{reviewId}/unlock`, and `review.lock` in the workspace.

## 12.1 Acquisition
On opening a NeedsReview or InReview workspace by a user with `canWork`:
1. Load workspace (read-only call).
2. If `lock` is null/expired, or owned by the caller, call `POST /lock` (body optional; send `correlationId`).
3. 200 `ReviewLockResponse` → editable mode; update lock state; `reviewStatus` from the response (acquiring on NeedsReview starts the review: NeedsReview → InReview). Refetch the workspace to obtain the new `rowVersion`, because acquisition changes the review.
4. 423 → read-only mode with conflict panel (12.6). 403 → read-only with "Assigned to {name}" (assignment ownership; not a lock problem). 409 → terminal; read-only.
If the lock is held by another unexpired user, `POST /lock` is not called; the workspace opens read-only directly. Approved and Rejected reviews never request a lock.

## 12.2 Renewal
A successful Save Draft extends the lock (server-owned). Additionally the client calls `POST /lock` (owner renewal) when the remaining time is under 3 minutes and the user is active (input in last 2 minutes), at most once per 60 seconds. A renewal failure with 423 switches to read-only (12.6).

## 12.3 Owner Display
Header chip: "Locked by you · expires {HH:mm}" or "Locked by {lockedByName} · expires {HH:mm}". Countdown in the lock tooltip.

## 12.4 Expiry Warning
Warning Toast and header chip turn warning at 2 minutes remaining ("Your lock expires in 2 minutes. Save your draft."), with a "Extend lock" action (calls `/lock`). At expiry: editing stays visible but the editable state is disabled, unsaved edits are kept in the client dirty map, and a banner offers "Reacquire lock" (calls `/lock`; if 200, refetch workspace and keep unsaved edits when `rowVersion` is unchanged; if the server draft changed, show the conflict flow of Section 22).

## 12.5 Read-Only Mode
Triggered by: lock owned by another; no `Review.Work`; assignment ownership (403); terminal status; lock expired. Effects: field values not editable, Save/Approve/Reject disabled with reason tooltip, notes read-only, viewer and field selection still work. Banner text states the cause.

## 12.6 Conflict Handling (423)
423 ProblemDetails includes `lockedBy` (guid) and `expiresAt`. Show: "This review is being edited by another user." with the lock owner name (from workspace `lockedByName` after refetch; otherwise "another reviewer") and expiry time. Actions: Return To Queue, Retry (re-call `/lock`), Refresh Workspace. A 423 on draft/approve/reject (lock lost or expired) additionally keeps unsaved edits, switches to read-only, and shows "Your lock was lost. Your draft saved before expiry is preserved."

## 12.7 403 vs 423
403 on lock/draft/approve/reject means assignment ownership or missing permission: show "This review is assigned to another reviewer." (or permission text); no Retry. 423 only means an unexpired lock held by another or a write without lock ownership.

## 12.8 Release
Leaving the workspace (Back, route change, tab close where possible) after acquiring calls `POST /unlock` (204, idempotent). If unsaved edits exist, the navigation confirmation (13.5) runs first. Unlock does not change ReviewStatus and keeps the draft. Tab close uses `fetch` with `keepalive`; failure is ignored since the lock expires.

## 12.9 Force Unlock
"Force Unlock" shown only with `Review.ForceUnlock` and a lock owned by another. Confirmation Dialog: "Release the lock held by {name}? Their unsaved work may be lost." Calls `POST /unlock`; 204 → refetch workspace and acquire the lock if `canWork`. 403 → permission message. The action is audited by the server (`forced=true`).

# 13. Draft Management UX

Source: `POST /reviews/{reviewId}/draft`.

## 13.1 Change Tracking
The store holds `dirtyFields: Map<fieldId, {original: string|null, current: string|null}>` plus `notesDirty`. Editing a field to a value different from its loaded value adds it; editing it back to the loaded value removes it. Dirty rows show an unsaved dot. Only dirty fields are sent (`modifiedFields`); this is sufficient because unlisted fields keep their last value. Whitespace-only counts as a value (server rule). `fieldValue` max 4000 chars; `modifiedFields` max 500 and unique `fieldId` (client blocks beyond 500: "Too many changes; save and continue").

## 13.2 Save Button
Tertiary "Save Draft" in the footer. Enabled when `canEdit` and (dirty fields or notes dirty) and no save in flight. Keyboard shortcut Ctrl+S. Request:
`{modifiedFields:[{fieldId, fieldValue, locationMetadata?}], notes, rowVersion, correlationId}`; `notes` is sent only when dirty; a new guid `correlationId` per user-initiated save, reused on automatic retry of the same save (the server is idempotent per correlationId). A draft is always savable: no client validation beyond length limits.

## 13.3 States
- Loading: button spinner, fields disabled during the request.
- Success (200): Toast "Draft saved"; replace `rowVersion` with response `rowVersion` (and the `ETag` header); replace `summary` with response `summary`; set `reviewStatus` from response (NeedsReview + lock holder becomes InReview); clear dirty entries that were sent; show "Saved {time}" in the footer. Then refetch the workspace to update field statuses (the response has no fields), merging only fields that are not dirty.
- Failure: see 13.4.

## 13.4 Failures
| Status | Behavior |
|--------|----------|
| 400 / 422 | Show message; 422 `errors[].field` for unknown `fieldId` or malformed `locationMetadata` → refetch workspace and keep dirty edits |
| 403 | Read-only, "assigned to another reviewer" or permission text |
| 409 | `state-conflict`: if `currentStatus` is Approved/Rejected → terminal read-only banner; otherwise rowVersion mismatch → Section 22 |
| 423 | Section 12.6 |
| 401 | Section 17 (edits preserved in memory) |
| 5xx / network | Error Toast with Retry; edits preserved |

## 13.5 Unsaved Change Detection And Confirmation
`beforeunload` handler and router blocker active while any dirty entry exists. Confirmation Dialog on leaving: "You have unsaved changes." Buttons: Save Draft and Leave (saves then navigates), Discard and Leave, Stay. Also shown before Refresh Workspace and Reset.

## 13.6 Reset Behavior
Per-field "Revert" restores the loaded value (removes dirty entry). Footer "Reset all" (with confirmation) clears all dirty entries and notes edits to the last loaded workspace values. Reset does not call the API. Reverting a saved Modified field to its original value is done by saving the original value, which the server treats as a revert (field no longer Modified); the original value is available only if captured in this session (8.6), otherwise Revert is disabled for server-saved edits.

## 13.7 Automatic Saving
None. Drafts are saved only by explicit user action (and the leave-confirmation path).

# 14. Approval UX

Source: `POST /reviews/{reviewId}/approve`. Allowed only from InReview with lock owned (server-owned). The primary button "Approve" is visible with `Review.Work`.

## 14.1 Client Validation (advisory)
Enabled when `canEdit` and `reviewStatus == InReview`. The client does not know which fields are required (schema-owned). It therefore does not block approval on its own; instead it warns before submit if fields exist with status `Missing` or `NeedsReview` ("N fields still need attention. Required fields must be resolved or the server will refuse approval."). Resolution rule shown in help text (server-owned): a required field must have a value and be Validated or Modified. A field the reviewer edits becomes Modified; confirming an existing NeedsReview value is done with the field's "Confirm value" action, which sends that field in `modifiedFields` with its unchanged `fieldValue`, resulting in Validated.
If a NeedsReview review is open and lock was acquired, review is already InReview. If the review is NeedsReview (lock not acquired), Approve is disabled: "Start the review first."

## 14.2 Confirmation Dialog
Syncfusion Dialog: "Approve this review?" with summary (issue count, modified fields count), optional Notes (max 2000). Buttons Cancel, Approve. Request: `{modifiedFields?, notes?, rowVersion, correlationId}`. Unsaved dirty fields are sent as `modifiedFields` (applied over the draft); omit `modifiedFields` when nothing is dirty.

## 14.3 Success
200 `ApproveReviewResponse`: Toast "Review approved"; workspace is refetched and becomes the read-only Approved view (lock is released by the server; no unlock call); stats and queue invalidated; show final summary. Navigation offers "Back to queue" and "Next review" (first item of Needs Review queue, requested with default ordering).

## 14.4 Errors
| Status | Behavior |
|--------|----------|
| 422 | Dialog stays closed, workspace shows "Cannot approve: required fields unresolved". Each `errors[]` item with `field` like `fields[VendorName]` and `code` (e.g. `MissingRequiredField`) is mapped by extracting `VendorName` and matching `fieldName`; matched rows get an error marker and message and the first is scrolled into view and selected (viewer navigates). Unmatched errors are listed in a Message |
| 409 | `currentStatus` terminal → read-only banner "This review is already {Approved/Rejected}"; else rowVersion mismatch → Section 22 |
| 423 | Section 12.6; unsaved edits preserved |
| 403 | Permission / assignment message (12.7) |
| 404 | Section 17 |
| 5xx / network | Error Toast, dialog remains for retry (same `correlationId`) |

# 15. Rejection UX

Source: `POST /reviews/{reviewId}/reject`. Secondary button "Reject"; enabled when `canEdit` and InReview.

## 15.1 Dialog
Syncfusion Dialog "Reject this review". Fields:
- **Reason** (required, 1–100 chars) — free-text code (server-defined as free text). Text box with counter.
- **Notes** (required, 1–2000 chars) — prefilled with current review notes.
- **Request re-extraction** (checkbox → `requiresReExtraction`, default off) with help text "A new extraction (and later a new review) will be created."
Buttons Cancel, Reject (danger). Reject is disabled until both required fields are non-empty after trim.

## 15.2 Request / Success
`{reason, notes, requiresReExtraction, rowVersion, correlationId}`. 200 `RejectReviewResponse` → Toast "Review rejected"; refetch workspace as Rejected read-only view; queue and stats invalidated. Draft data is retained by the server. The Rejected view shows the reason, notes and re-extraction flag from the response held in session, or from the audit entry (8.9).

## 15.3 Validation Messages
Client: "Reason is required.", "Reason must be 100 characters or fewer.", "Notes are required.", "Notes must be 2000 characters or fewer." Server 422/400 `errors[]` are shown beside the matching field by `field`, otherwise in a Message.

## 15.4 Errors
409 (terminal state or rowVersion), 423, 403, 404, 5xx follow Section 14.4 semantics. Unsaved field edits are not sent with reject (the server retains the saved draft only); the dialog warns "Unsaved field changes will not be kept" when dirty entries exist and offers Save Draft first.

# 16. PDF Viewer Integration

`viewer.documentUrl` SHALL contain the API endpoint required by the PDF Viewer to load the review document. The client loads the document directly from it and never derives, constructs, translates or replaces it with another endpoint.

Control: Syncfusion PDF Viewer (the existing `DocumentViewerPanel`). Document source `viewer.documentUrl` (the existing document content API, fetched with the bearer token), `viewer.contentType` (`application/pdf`), `viewer.pageCount`, `viewer.coordinateUnit` (`points` or `normalized`). Only `fields[].locationMetadata` (`pageNumber`, `x`, `y`, `width`, `height`) drives navigation; `boundingBoxReference` is never used.

## 16.1 Loading
Viewer loads after workspace load. Failure to load the document shows an in-panel error with Retry; the field panel stays usable. Loading uses a Skeleton.

## 16.2 Coordinate Handling
Origin and unit are those of the extraction engine; the client does not guess. `points`: values are in PDF points of the page; the highlight is positioned using the page's point size and current zoom (rect = x·zoom, y·zoom, width·zoom, height·zoom in page space). `normalized`: values are fractions (0–1) of page width/height. Highlights recompute on zoom, resize and page render.

## 16.3 Field Selection Behavior
Click/Enter on a field row → select it (`selectedFieldId`), then navigate (16.4) and highlight (16.5). Selecting another field replaces the highlight. Clicking a highlight in the viewer selects the matching row (a rectangle belongs to exactly one field; overlapping rectangles select the smallest area). Clearing selection (Esc) removes the highlight.

## 16.4 Navigation Flow
```text
Field select -> locationMetadata present? 
  yes -> go to locationMetadata.pageNumber -> scroll the rectangle into view -> draw highlight
  no  -> pageNumber known? yes -> go to pageNumber, no highlight
                           no  -> no navigation, no highlight
```
`locationMetadata.pageNumber` equals the field `pageNumber` when both exist (server rule); if they differ the client uses `locationMetadata.pageNumber`.

## 16.5 Highlight Flow
One rectangle overlay per selected field, accent border plus semi-transparent fill (not colour alone: also a 2px border). The highlight persists across page navigation until selection changes. Modified fields keep their original `locationMetadata` unless the draft supplied a new one.

## 16.6 Missing Location
Field with `locationMetadata = null` (typically Missing): row is listed and selectable; if `pageNumber` known, navigate to it and show an info notice "No location available for this field"; otherwise only the notice. Screen readers announce the notice.

## 16.7 Re-drawn Region (optional draft input)
The draft contract accepts `locationMetadata` for a field. The client exposes it as a "Set location" mode: the reviewer draws a rectangle on the page; the client converts it to `viewer.coordinateUnit`, validates `width>0, height>0, x≥0, y≥0, pageNumber≥1`, and sends it in `modifiedFields[].locationMetadata`. A location change makes the field dirty.

## 16.8 Zoom
Controls: zoom in/out, fit width, fit page, percentage. Default fit width. Highlight is re-projected on every zoom. Zoom level is a viewer-state value retained while the workspace is open.

## 16.9 Multi-Page
Page navigator (previous, next, page input) bounded by `viewer.pageCount`. Current page is synchronized to the selected field's page. Manual page navigation does not change selection. Thumbnails optional via viewer toolbar.

## 16.10 Synchronization Rules
1. Selection → viewer (page + highlight) is the primary direction.
2. Viewer highlight click → selection (16.3).
3. Page change by the user keeps the selection and highlight; highlight is only drawn on its page.
4. Workspace reload keeps `selectedFieldId` if still present and re-applies highlight.
5. Saving a draft does not move the viewer.
6. Read-only workspaces keep full viewer and selection behavior.

Viewer toolbar also provides text search. Keyboard: arrow keys navigate pages when the viewer is focused.

# 17. Error Handling

All non-2xx responses are parsed as RFC 9457 `application/problem+json` into `ProblemDetails {type, title, status, detail, instance, correlationId, errors[], lockedBy, expiresAt, currentStatus}`. If the body is not ProblemDetails, synthesize `title` from the HTTP status. `detail` is shown to the user; `correlationId` is shown as "Reference: {id}" and copyable. Internal details are never invented.

| Status | type suffix | User-facing behavior |
|--------|-------------|----------------------|
| 400 | `validation-error` | Show `detail`/`errors[]` beside fields; for queue parameters reset invalid ones and refetch |
| 401 | `unauthorized` | Preserve unsaved state in memory, trigger sign-in; after re-auth, return to the same route. Queue/read failures do not lose filters |
| 403 | `forbidden` | Missing permission → 403 page or disabled control with message (Section 6). Assignment ownership on lock/draft/approve/reject → read-only banner "This review is assigned to another reviewer." No Retry |
| 404 | `not-found` | "Review not found" page with Return To Queue (also other-tenant ids) |
| 409 | `state-conflict` | If `currentStatus` present and terminal → read-only banner and refetch. Otherwise rowVersion mismatch → Section 22 |
| 422 | `unprocessable-entity` | Map `errors[]` to fields (`fields[Name]` → field row; other `field` values → matching form input); approve flow per 14.4; assign flow per 9.3 |
| 423 | `review-locked` | Section 12.6 |
| 500 | `internal-error` | "Something went wrong." with Retry and reference id; edits preserved |
| Network / timeout | — | "Unable to reach the server." with Retry; queue request timeout 15 s |

Unrecognized statuses are treated as 500. Error UI uses Syncfusion Message (inline) and Toast (transient); errors that require action are inline, never Toast only. Unknown enum values from the server render as the raw string with a neutral style and are logged; they do not crash the view.

# 18. Accessibility

Target WCAG 2.2 AA.
- Full keyboard operation: tabs (arrow keys), grid navigation, field row selection (Enter/Space), editing (F2/Enter), dialogs (focus trap, Esc closes, focus returns to trigger), shortcut Ctrl+S documented in a help tooltip.
- Splitter resizable by keyboard.
- Status, reason and confidence are never colour-only: icon + text.
- Contrast ≥ 4.5:1 text, 3:1 UI components and highlight border; visible focus indicators.
- Live regions: `aria-live="polite"` for save success, lock expiry warning, stats refresh; `role="alert"` for errors and 423/409 banners.
- Grid has `aria-label` ("Review queue", "Extracted fields"), `aria-busy` while loading, column headers with sort state announced.
- PDF Viewer toolbar controls labelled; selection announces "{field name}, page {n}" and the missing-location notice.
- Timeline uses an ordered list with time elements.
- Respect `prefers-reduced-motion` (no animated highlight transitions).
- Countdown does not announce every second; announces at 2 minutes and at expiry.

# 19. Responsive Design

| Breakpoint | Layout |
|------------|--------|
| Desktop (≥1200 px) | Splitter 70% viewer / 30% validation panel; footer actions fixed; queue shows all columns |
| Tablet (768–1199 px) | Splitter 60 / 40; queue hides Updated and Assigned To (available in row expand) |
| Mobile (<768 px) | Single column: Header → Viewer → Validation Panel → Actions; queue becomes card list showing Document, Status, Reason, Issues, Confidence; filters in a collapsible panel; dialogs full-screen |

Touch targets ≥ 44×44 px on mobile. Selecting a field on mobile scrolls the viewer into view. Sticky action bar at the bottom on mobile. Content reflows at 400% zoom without horizontal scrolling of the page.

# 20. State Management

Server state: TanStack Query (cache keys below). UI state: a store slice per concern. Server state is never copied into the store except where noted.

| State | Contents | Storage |
|-------|----------|---------|
| Client State | permissions (from token), user id (`sub`), tab, queue params | Store + URL query string |
| Review State | queue pages, `reviewStatus`, `review` object | Query `['reviews', params]`, `['review', id, 'workspace']` |
| Workspace State | selected field, field filter chip, active validation tab, notes draft | Store |
| Viewer State | current page, zoom, `selectedFieldId`, highlight rect, loaded flag | Store |
| Lock State | `lock`, `mode` (editable/readOnly/acquiring), countdown, renewal timestamps, `readOnlyReason` | Store (lock data seeded from workspace/lock responses) |
| Draft State | `dirtyFields`, `notesDirty`, `rowVersion`, `lastSavedAt`, `saving` | Store |
| Audit State | filters, page, expanded entries, export progress | Query `['review', id, 'audit', params]` + store |
| Statistics State | `ReviewStatsResponse` | Query `['reviews','stats']` |
| Error State | last ProblemDetails per scope (queue, workspace, action, audit, stats) | Store |
| Loading State | derived from query/mutation status; per-action flags | Query status |

Invalidation: any successful mutation invalidates `['reviews']` (queue) and `['reviews','stats']`; draft/lock/approve/reject/assign/reassign also invalidate the workspace. Workspace `staleTime` 0 and no background refetch while there are dirty fields. The workspace store is reset on route change to another `reviewId`. Mutations are never retried automatically except network failures (one retry with same `correlationId`) for draft/approve/reject/assign/reassign.

# 21. API Integration Contracts

Base `/api/v1`. Bearer JWT. Responses `application/json` or `application/problem+json`. JSON camelCase; enums are PascalCase strings; ids guid; timestamps ISO 8601 UTC; `rowVersion` is an opaque base64 string (never parsed).

## 21.1 Requests And Responses Summary

| Operation | Method / Path | Permission | Request | Success | Errors |
|-----------|---------------|------------|---------|---------|--------|
| getReviewQueue | GET `/reviews` | Read | query (below) | 200 `ReviewQueueResponse` | 400,401,403 |
| getReviewWorkspace | GET `/reviews/{reviewId}/workspace` | Read | — | 200 `ReviewWorkspaceResponse` + `ETag` | 401,403,404 |
| acquireReviewLock | POST `/reviews/{reviewId}/lock` | Work | optional `{correlationId}` | 200 `ReviewLockResponse` | 401,403,404,409,423 |
| releaseReviewLock | POST `/reviews/{reviewId}/unlock` | Work (own) / ForceUnlock | — | 204 | 401,403,404,409 |
| saveReviewDraft | POST `/reviews/{reviewId}/draft` | Work | `SaveReviewDraftRequest` | 200 `SaveReviewDraftResponse` + `ETag` | 400,401,403,404,409,422,423 |
| approveReview | POST `/reviews/{reviewId}/approve` | Work | `ApproveReviewRequest` | 200 `ApproveReviewResponse` | 401,403,404,409,422,423 |
| rejectReview | POST `/reviews/{reviewId}/reject` | Work | `RejectReviewRequest` | 200 `RejectReviewResponse` | 401,403,404,409,422,423 |
| assignReview | POST `/reviews/{reviewId}/assign` | Assign | `AssignReviewRequest` | 200 `AssignReviewResponse` | 400,401,403,404,409,422 |
| reassignReview | POST `/reviews/{reviewId}/reassign` | Assign (+Manage if locked) | `ReassignReviewRequest` | 200 `ReassignReviewResponse` | 400,401,403,404,409,422 |
| getReviewAudit | GET `/reviews/{reviewId}/audit` | Audit.Read | query | 200 `ReviewAuditResponse` | 401,403,404 |
| getReviewStats | GET `/reviews/stats` | Read | — | 200 `ReviewStatsResponse` | 401,403 |

All POST bodies reject unknown properties: the client sends only the documented properties.

## 21.2 Queue Query Parameters
`page` (int ≥1, default 1), `pageSize` (1–100, default 10), `status` (repeatable ReviewStatus), `reason` (repeatable ReviewReason), `assignedTo` (guid or `me`), `search` (≤200), `updatedFrom`/`updatedTo` (date-time, from ≤ to), `sortBy` (`issueCount|confidence|documentName|updatedAt|priority`), `sortDirection` (`asc|desc`, default `desc`).

## 21.3 DTOs

```ts
type ReviewStatus = 'NeedsReview' | 'InReview' | 'Approved' | 'Rejected';
type FieldValidationStatus = 'Validated' | 'NeedsReview' | 'Missing' | 'Modified';
type ReviewReason = 'LowConfidence' | 'MissingRequiredField' | 'ValidationError'
                  | 'ClassificationUncertain' | 'ManualReviewRequired';

interface LocationMetadata { pageNumber: number; x: number; y: number; width: number; height: number; }

interface ExtractionField {
  fieldId: string; fieldName: string; fieldValue: string | null; confidence: number; // 0..1
  source: string; pageNumber: number | null;
  validationStatus: FieldValidationStatus; locationMetadata: LocationMetadata | null;
}

interface ReviewSummary {
  totalFields: number; validatedFields: number; needsReviewFields: number; missingFields: number;
  modifiedFields: number; issueCount: number; overallConfidence: number;
}

interface ReviewQueueItem {
  reviewId: string; documentName: string; reviewReason: ReviewReason; issueCount: number;
  confidence: number; reviewStatus: ReviewStatus; updatedAt: string;
  assignedTo?: string; assignedToName?: string; lockedBy?: string;
}
interface ReviewQueueResponse { items: ReviewQueueItem[]; totalCount: number; page: number; pageSize: number; hasMore: boolean; }

interface ReviewLock { lockedBy: string; lockedByName: string; acquiredAt: string; expiresAt: string; isOwnedByCaller: boolean; }
interface ReviewDetail {
  reviewId: string; documentId: string; extractionId: string; documentName: string; documentType: string;
  reviewStatus: ReviewStatus; reviewReason: ReviewReason; reasons: ReviewReason[];
  assignedTo: string | null; assignedToName: string | null; createdAt: string; updatedAt: string;
  lock: ReviewLock | null; notes: string | null; rowVersion: string;
}
interface ReviewViewer { documentUrl: string; contentType: string; pageCount: number; coordinateUnit: 'points' | 'normalized'; }
interface ReviewWorkspaceResponse { review: ReviewDetail; summary: ReviewSummary; viewer: ReviewViewer; fields: ExtractionField[]; }

interface FieldChange { fieldId: string; fieldValue: string | null; locationMetadata?: LocationMetadata; }
interface SaveReviewDraftRequest { modifiedFields: FieldChange[]; notes?: string; rowVersion: string; correlationId: string; }
interface SaveReviewDraftResponse { reviewId: string; reviewStatus: ReviewStatus; summary: ReviewSummary; savedAt: string; rowVersion: string; }

interface ReviewLockResponse { reviewId: string; lockedBy: string; lockedByName: string; acquiredAt: string; expiresAt: string; reviewStatus: ReviewStatus; }

interface ApproveReviewRequest { modifiedFields?: FieldChange[]; notes?: string; rowVersion: string; correlationId: string; }
interface ApproveReviewResponse { reviewId: string; reviewStatus: 'Approved'; approvedBy: string; approvedAt: string; summary: ReviewSummary; }

interface RejectReviewRequest { reason: string; notes: string; requiresReExtraction: boolean; rowVersion: string; correlationId: string; }
interface RejectReviewResponse { reviewId: string; reviewStatus: 'Rejected'; rejectedBy: string; rejectedAt: string; reason: string; requiresReExtraction: boolean; }

interface AssignReviewRequest { reviewerId: string; notes?: string; rowVersion: string; correlationId?: string; }
interface AssignReviewResponse { reviewId: string; assignedTo: string; assignedToName: string; assignedAt: string; reviewStatus: ReviewStatus; }
interface ReassignReviewRequest { toReviewerId: string; reason: string; notes?: string; rowVersion: string; correlationId?: string; }
interface ReassignReviewResponse { reviewId: string; previousReviewer: string; newReviewer: string; reassignedAt: string; reviewStatus: ReviewStatus; }

type ReviewAuditEventType = 'ReviewCreated'|'ReviewAssigned'|'ReviewReassigned'|'ReviewStarted'|'ReviewLocked'
  |'ReviewUnlocked'|'ReviewDraftSaved'|'FieldModified'|'ReviewApproved'|'ReviewRejected';
interface FieldSnapshot { fieldValue: string | null; validationStatus: FieldValidationStatus; locationMetadata: LocationMetadata | null; }
interface ReviewAuditEntry {
  auditId: string; reviewId: string; tenantId: string; eventType: ReviewAuditEventType; occurredAt: string;
  actor: { id: string; name: string; role: string };
  fieldChanges?: { fieldId: string; fieldName: string; before: FieldSnapshot; after: FieldSnapshot }[];
  changes?: Record<string, { before: unknown; after: unknown }>;
  context?: { correlationId?: string; ipAddress?: string };
}
interface ReviewAuditResponse { items: ReviewAuditEntry[]; totalCount: number; page: number; pageSize: number; hasMore: boolean; }

interface ReviewStatsResponse {
  byStatus: Record<ReviewStatus, number>; byReason: Record<ReviewReason, number>;
  averageReviewDurationSeconds: number | null; oldestNeedsReviewAt: string | null;
}
```
`ReviewAuditResponse` paging fields follow the queue pattern (`items` plus paging fields); additional entry properties not listed (for example lock/assignment details) are read from `changes`. The audit query parameters are `page`, `pageSize`, `eventType`, `fieldId`.

## 21.4 ProblemDetails Mapping
```ts
interface ProblemDetails { type: string; title: string; status: number; detail?: string; instance?: string;
  correlationId?: string; errors?: { field: string; message: string; code: string }[];
  lockedBy?: string; expiresAt?: string; currentStatus?: ReviewStatus; }
```
Map by `status` first, then by `type` suffix (Section 17). `errors[].field` forms: `fields[<FieldName>]` or request property names.

## 21.5 DTO And Enum Mapping
- Enum wire values map one-to-one to the types above. Display labels: add spaces before capitals (`NeedsReview` → "Needs Review").
- `confidence`, `overallConfidence`: 0–1 → percent for display.
- `ReviewQueueItem` → view model `{id, name, reason, issues, confidencePct, status, updatedAt, assignee, isLocked}`.
- `ExtractionField` → view model adds `isDirty`, `original`, `hasLocation` (`locationMetadata != null`), `confidenceBand`.
- Deprecated properties are ignored if present and never sent.

# 22. ETag And RowVersion Handling

- `review.rowVersion` (workspace) equals the `ETag` response header (same opaque value, quotes stripped). The client stores one value `rowVersion` per open workspace.
- Mutations (draft, approve, reject, assign, reassign) send `rowVersion` in the request body. `If-Match` is not sent (the server does not read it).
- Lock/unlock are not governed by `rowVersion`; the client does not send it.
- Every successful mutation changes `rowVersion`. Draft responses return the new value (body and `ETag`); approve/reject/assign/reassign/lock responses do not, so the client refetches the workspace to obtain it. The client never reuses a `rowVersion` after a mutation.
- Concurrency handling on 409 `state-conflict` without terminal `currentStatus`: show Dialog "This review was changed elsewhere." with actions **Reload** (refetch workspace, update `rowVersion`, keep dirty edits for fields whose server value did not change and flag conflicting fields) and **Cancel**. After Reload, the user re-submits explicitly; the client does not auto-retry a conflicting write.
- Two quick saves from the same client are serialized (queue the second until the first returns, using the new `rowVersion`).

# 23. Notification Strategy

Syncfusion Toast (top-right, polite, auto-dismiss 5 s; errors persist until dismissed) for transient results; inline Message for blocking states.

| Event | Notification |
|-------|--------------|
| Draft saved | Toast success "Draft saved" |
| Approved / Rejected | Toast success |
| Assigned / Reassigned | Toast success with reviewer name |
| Lock acquired | None (header chip only) |
| Lock expiring (2 min) | Toast warning with Extend action |
| Lock lost / 423 | Inline banner (persistent) |
| 409 conflict | Dialog (Section 22) |
| Stats failure | Single Toast per failure streak |
| Export complete / failed | Toast |
| Permission denied | Inline message at the control |

No push or real-time notifications in V1 (server defines none); data freshness relies on refetch rules (Section 20). Server-side assignment alerts, if delivered, belong to the Notification service and are outside this client.

# 24. Testing Strategy

Tools: Vitest (unit/component), React Testing Library, MSW for API mocking, Playwright (E2E), axe-core (accessibility).

| Type | Scope and key cases |
|------|---------------------|
| Unit | enum/label mapping; confidence banding (95/80 boundaries); percent conversion; ProblemDetails parser (all statuses, non-JSON bodies); dirty map (add, revert removes, whitespace is a value); capability derivation (`canWork/canEdit/...`); coordinate projection for `points` and `normalized`; CSV formula-injection escaping; query-string sanitizing |
| Component | Queue grid per tab (columns, badges, empty/loading/error); reason filter; search max 200 and debounce; field grid (statuses, modified badge, missing "No value"); lock banner variants; dialogs (approve, reject validation, assign); History timeline and field-change view |
| Integration (MSW) | Queue params serialization (repeatable `status`/`reason`, `assignedTo=me`); stats badges; workspace rendering from `ReviewWorkspaceResponse`; draft request body and rowVersion replacement from body and `ETag`; approve 422 → field error mapping; deprecated fields ignored |
| E2E (Playwright) | Open Needs Review → lock acquired → edit → save draft → approve → read-only Approved; reject with re-extraction; lock conflict read-only; assign/reassign; History tab and export; deep link 404; unauthorized 401 flow; navigation guard with unsaved edits |
| Accessibility | axe-core on queue, workspace, each dialog, History; keyboard-only run of the full approve flow; focus return after dialogs; live-region announcements; 200% and 400% zoom; reduced motion |
| Permission | Matrix per permission in Section 6: hidden/disabled/visible controls for Read-only, Reviewer, Manager, Auditor, ForceUnlock users; route guard 403 page; History tab hidden without `Review.Audit.Read` |
| Concurrency | Draft with stale `rowVersion` → 409 → reload dialog; keep non-conflicting dirty edits; no auto-retry; serialized double-save; terminal `currentStatus` handling |
| Locking | Acquire on open; 423 conflict panel and actions; renewal at < 3 min; expiry warning at 2 min; reacquire after expiry; 403 vs 423 messages; unlock on leave (204); force unlock confirm; approved/rejected never request lock |
| Draft | Partial `modifiedFields` only; notes sent when dirty; revert removes entry; reset all; leave-confirmation three options; failure keeps edits; correlationId reuse on retry |
| Approval | Warning with unresolved fields; confirmation dialog; success → read-only; 422 per-field mapping and scroll/select; 409 terminal; 423 |
| Assignment | Visibility by permission; assign vs reassign payloads; locked reassign requires Manage; 422 on reviewer; success refetch; ownership indicators |
| Audit | Pagination and filters params; field-change before/after; "View in document"; export CSV/JSON across pages incl. abort; 403 hides tab |

Coverage target: ≥ 80% lines for `src/features/review`. All tests run in CI; E2E uses MSW-backed or mock server contracts matching Section 21.

# 25. Acceptance Criteria

1. Queue tabs Needs Review, In Review, Approved, Rejected and My Reviews load from `GET /reviews` with the exact parameters of 7.1; Needs Review is the default on every load.
2. Queue columns, indicators (status, reason, locked, assignment), search (≤200), reason/date/assigned filters, sort options, pagination (1–100) and empty/loading/error states behave as in Section 7; no repository fields appear.
3. Tab badges and summary strip use `GET /reviews/stats` and degrade gracefully on failure.
4. The workspace renders header, metadata, summary, issue summary, all reasons, assignment, lock, notes, field list and PDF viewer from one `GET /workspace` call, which does not lock the review.
5. Field statuses are exactly Validated, NeedsReview, Missing, Modified; ReviewStatus values are exactly NeedsReview, InReview, Approved, Rejected; both are never conflated.
6. Selecting a field navigates the viewer to `locationMetadata.pageNumber` and highlights `x,y,width,height` in `viewer.coordinateUnit`; null location is handled per 16.6; no deprecated bounding-box fields are read.
7. Lock acquisition, renewal, expiry warning, read-only mode, force unlock, 423 and 403 handling work as in Section 12.
8. Save Draft sends only changed fields with `rowVersion` and `correlationId`, replaces `rowVersion` from the response, tracks unsaved changes and prompts before leaving.
9. Approve and Reject follow Sections 14 and 15 including 422/409/423 handling, required Reject reason and notes, and optional re-extraction.
10. Assign and Reassign follow Section 9 and require `Review.Assign`; locked reassign requires `Review.Manage`.
11. History shows the audit timeline with filters, pagination, field before/after and CSV/JSON export, only with `Review.Audit.Read`.
12. All six permissions show, hide or disable controls exactly as in Section 6; the server response remains authoritative.
13. Every error status 401, 403, 404, 409, 422, 423, 500 behaves as in Section 17 using ProblemDetails.
14. `rowVersion` (and `ETag`) are handled as in Section 22; `If-Match` is never sent.
15. Layout matches Section 19 at desktop, tablet and mobile; Section 18 accessibility requirements pass axe and keyboard tests.
16. Syncfusion EJ2 controls are used wherever one exists (Section 3).
17. All tests of Section 24 pass; coverage ≥ 80%.
