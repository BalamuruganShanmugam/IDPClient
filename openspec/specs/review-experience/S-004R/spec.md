# S-004R Enterprise Review Experience — Client Specification

Spec format: leaf-v3
Specification ID: S-004R
Domain: review-experience
Repository: client
Status: APPROVED_FOR_CLIENT_IMPLEMENTATION
Planning status: READY_FOR_CLIENT_WORK_PACKAGE_EXECUTION

Derived, without behavior change, from the approved sources:
- `openspec/architecture/review-experience/S-004R-Enterprise-Review-Experience.md` (client behavior spec; server spec v2.0 wins on conflict)
- `openspec/architecture/review-experience/S-004R-Client-Architecture-Lock.md` (architecture lock)
- `.agent/plans/S-004R-{Feature-Decomposition,Backlog,Implementation-Plan}.md`

This leaf is the citable spec required by the Context Gate (`GATE SPEC: leaf-v3`). The architecture documents remain the full source of truth; this leaf cites, and does not replace, them.

---

# Overview

The Review module is the Human Validation Center. Reviewers work four queues (Needs Review, In Review, Approved, Rejected, plus My Reviews), open a review in a workspace that combines a Syncfusion PDF Viewer with an editable extracted-field list, and save a draft, approve or reject. The client consumes eleven endpoints. The server owns all workflow, locking, validation and audit rules; the client renders state, prevents obviously invalid actions, and always defers to server responses.

# Business Context

- Extraction is automatic but imperfect; low-confidence and required-but-missing fields require human validation before a document is accepted.
- Review is the human-in-the-loop gate between extraction and completion.
- Reviewer and Manager roles: Reviewers validate their assigned documents; Managers can assign, reassign and override.

# Goals

- Reviewers can find, open, validate, edit and complete reviews with full traceability.
- The review workspace reuses the existing PDF viewer experience additively; the viewer architecture is not redesigned.

# Non Goals

- Server workflow, state machine, locking rules, validation rules or audit contracts (server spec v2.0 owns them).
- Any change to the existing repository, upload or extraction experiences beyond the listed additive exceptions.
- Bulk operations, custom review flows, or new document types.

# Architecture Constraints

- **AC-1 (Lock D01–D09):** Reuse and additively extend `ReviewWorkspacePage`, `DocumentViewerPanel`, `ExtractionFieldsGrid`, `ViewerSynchronizationService`, `DocumentNavigationService`, `HighlightOverlayLayer`. Extensions are additive and optional; default behavior of each stays identical.
- **AC-2 (Lock D02/D03):** One viewer framework only: Syncfusion `PdfViewerComponent` as wrapped by `DocumentViewerPanel`. No second viewer, wrapper or iframe.
- **AC-3 (Lock D06):** `viewer.documentUrl` is the canonical, only document source in the Review Workspace.
- **AC-4 (Lock D07/D08):** Review code lives under `src/features/review-workspace/{api,mappers,queries,permissions,...}`. A review-specific HTTP helper is added beside `services/apiClient.requestJson`; `requestJson` is unchanged.
- **AC-5 (Lock D05):** `ReviewWorkbenchPage` and `review.validation.ts` are not used, imported or copied by review workflows. Required-field resolution is server-owned.
- **AC-6 (Lock D09):** Review UI state (lock, draft/dirty, notes, conflicts) is isolated in a new `reviewSession` slice; the existing `reviewWorkspaceSelection` slice is reused for selection only.
- **AC-7:** Server spec v2.0 wins over any client document on conflict.

# Client Requirements

## R1 Review Queue
- F1 Queue route `/review/queue` with tabs (Needs Review, In Review, Approved, Rejected, My Reviews), grid columns `{id, name, reason, issues, confidencePct, status, updatedAt, assignee, isLocked}`, paging and filters; the existing `/review/queue` processing-monitor route is preserved unchanged.
- **Acceptance:** queue renders server DTOs (`ReviewQueueItem` mapping, confidence 0–1 → percent), paging follows the server pattern, legacy processing route untouched.

## R2 Read-Only Workspace
- F1 `/review/:reviewId` route reusing `ReviewWorkspacePage` with the server workspace DTO (header, reasons, fields, notes, lock, assignment, status); no lifecycle/classification/summary panels in review mode; `documentUrl` loads the PDF.
- **Acceptance:** legacy mode behavior identical when `reviewId` absent; review mode renders server data only.

## R3 Locking
- F1 Acquire/release lock with countdown banner, expiry, keepalive; `423 review-locked` and lock-loss handling per Lock Section 12.
- **Acceptance:** lock is server-authoritative; unload unlock is best-effort only; lock/unlock sends no `rowVersion`.

## R4 Draft Editing And Save
- F1 `ExtractionFieldsGrid` gains optional `editable`, `onValueChange`, dirty/Modified markers, row key by `fieldId`, error markers; defaults keep read-only legacy rendering.
- F1 Draft save sends `rowVersion` in body (no `If-Match`); new `rowVersion` returned in body and `ETag`; no auto-retry on 409.
- **Acceptance:** grid defaults identical; two quick saves serialized using the new `rowVersion`.

## R5 Approve / Reject
- F1 Approve blocked until all required fields are populated (server-enforced list); reject requires a reason; actions refresh workspace and update queue.
- **Acceptance:** approve/reject flows follow spec Sections 14 and 9.5; workspace refetched to obtain the new `rowVersion`.

## R6 Assignment (Phased)
- F1 Phase 1 (until the Reviewer Directory API exists): "Assign To Me" only, via the caller's `sub` guid; the reviewer picker is not available; reassignment to other reviewers disabled; UI clearly states the limitation. Phase 2 (after the API exists): assign, reassign, reviewer search, picker, filtering and validation fully supported.
- F1 Assignment is implemented behind a `ReviewerLookupProvider` abstraction so Phase 2 requires no redesign of the workspace, assignment dialog, assignment services or queue.
- **Acceptance:** `Review.Assign` gates the UI; 422 validation errors shown inline beside the selector.

## R7 Audit
- F1 Paged `GET /audit` with filters `page`, `pageSize`, `eventType`, `fieldId`; History tab renders a timeline from `ReviewAuditEntry`; client tolerant of unconfirmed paging field names (`S-004R-DEP-002`).
- **Acceptance:** audit read requires `Review.Audit.Read`; no write path from the client.

## R8 Statistics
- F1 `ReviewStatsResponse` (`byStatus`, `byReason`, average duration, oldest) surfaced on the queue page.
- **Acceptance:** stats render server values; no client-side derivation.

## R9 Permissions
- F1 `Review.Read`, `Review.Edit`, `Review.Approve`, `Review.Reject`, `Review.Assign`, `Review.Manage`, `Review.Audit.Read`; `usePermissions` gates controls; insufficient permission hides or disables controls with the spec's messages.
- **Acceptance:** controls gated exactly per spec Section 6; no client-side role invention.

## R10 Error Handling, Concurrency, Validation
- F1 ProblemDetails mapped by `status` then `type` suffix (Section 17); 409 `state-conflict` shows the Reload/Cancel dialog; `rowVersion`/ETag handling per Lock Section 22; unknown enum values render as raw strings and never crash.
- **Acceptance:** error states per spec Section 17 and Lock Sections 12–13.

# Server Requirements (Client Assumptions Only)

- **SR-1** The eleven endpoints, DTOs, enum wire values, locking and audit contracts are as in S-004R server spec v2.0. The client assumes, not defines, them.
- **SR-2** Suggested (not contractual) Reviewer Directory API: `GET /api/v1/review/reviewers` returning User Id, Display Name, Email, Active Status (`S-004R-DEP-001`, non-blocking; Phase 2 only).
- **SR-3** Audit paging field names to be confirmed (`S-004R-DEP-002`, non-blocking; client parser is tolerant).
- **SR-4** `viewer.documentUrl` serves PDF bytes for authenticated GET (`S-004R-DEP-003`, non-blocking; client treats it as canonical per AC-3).

# R-ABBYY Structured Data Form (IDP-1003)
Follows ABBYY Vantage Manual Review on the S005R FR-7D.1 schema, using the workspace `structure` and the fields' `schemaPath`, `rowIndex` and `required` (server FR-7D.2).
- F1 With a structure, the Extraction panel shows only schema fields (server FR-7D.3), in schema order: simple fields as cards, multiple-items fields as value lists, groups as collapsible sections. A field that was not extracted is shown only when the schema marks it required ("Not extracted. This field is required."); a group with nothing to show is hidden. Fields that match no schema field are not shown, searched or counted. Search or a filter other than All Fields shows the flat list of schema fields, with the table and row of each table cell.
- F2 Tables are not shown as grids: each table cell is a card in row order, labelled with its table and row ("Line Items · Row 2 · Amount"); a repeating group's members likewise ("Accounts · Item 2 · Account Number"). No column menu.
- F3 The document viewer highlights only the fields the pane shows.
- F4 Required fields and columns carry `*`. An empty required field, a rule error or a draft error marks the field red; a group's name turns red with "Has errors" when anything inside it does.
- F5 Rule errors from `validation.issues` are listed under the form; each entry selects and focuses its field. Each field also shows its rule messages.
- F6 "Next error" moves through format errors (fields still needing review) first and rule errors second, in form order, wrapping around, and focuses the field. Tab and Shift+Tab move between elements.
- Not included: adding or deleting table rows (drafts can only change existing fields), drawing field regions, per-character confidence, changing the document type.
- **Acceptance:** `test/components/structuredReviewForm.test.tsx` passes and the existing review-workspace tests pass.

# R-Requirements IDP-1008 (best value, version pinning, schema matching)
- F1 (REQ-1) The server sends only a single-value field's best value; the pane shows nothing else for that field.
- F2 (REQ-2) The header's Version shows the package version the review is pinned to (`packageVersion`), falling back to the schema version.
- F3 (REQ-3) A field renamed by schema matching shows "Document label: <label>" with a tooltip, when the label differs from the field's label.

# Dependencies

| ID | Dependency | Type | Blocking |
|---|---|---|---|
| S-004R-DEP-001 | Reviewer Directory API | Server contract | No — affects reviewer picker, Assign, Reassign (Phase 2) only |
| S-004R-DEP-002 | Audit paging field confirmation | Server confirmation | No |
| S-004R-DEP-003 | `documentUrl` byte-serving confirmation | Server confirmation | No |

None blocks the Review Queue, Workspace, Locking, Draft Save, Approve, Reject, Audit or Statistics work packages.

# Work Package References

`.agent/plans/S-004R-Client-Implementation-Plan.md` WP-CS004R-01 … WP-CS004R-14, in dependency order:

1. Foundations (characterization tests, fixtures)
2. Review API layer
3. Compatibility layer (fieldId + highlight)
4. Permissions
5. Review queue
6. Read-only workspace
7. Locking
8. Draft editing
9. Approve / Reject
10. Assignment (Phase 1 through the lookup abstraction)
11. Audit
12. Statistics
13. Integration
14. Production hardening

# Acceptance Criteria

- **AC-8.1** Characterization tests for all protected components pass before and after every package (protected components below).
- **AC-8.2** All 22 integration gaps are closed by the sections referenced in the behavior spec; no gap is invented or dropped.
- **AC-8.3** Every work package passes build, lint, unit, integration, regression, architecture and protected-component validation; `NOT RUN` is never recorded as `PASS`.
- **AC-8.4** Reviewer directory absence does not block any package other than Phase 2 assignment/reassignment enhancements.
- **AC-8.5** No existing route, viewer behavior, field navigation, highlighting or repository integration regresses.

# Implementation Constraints

- **IC-1** Protected components (Lock Section 5) — behavior-frozen; additive, optional-prop exceptions only, each preceded by characterization tests: `DocumentViewerPanel`, `DocumentViewerService`, `DocumentNavigationService`, `ViewerSynchronizationService`, `HighlightOverlayLayer`, `useDocumentContentQuery`, `DocumentViewerPage`, `ExtractionViewerPage`, repository integration, `apiClient.requestJson`, the legacy `reviewWorkspace.service` normalizer, the `/documents/:documentId/review` route.
- **IC-2** Untouched: `ReviewWorkbenchPage`, `review.validation.ts`, `ProcessingStatusPage`, `WorkflowApprovalPage`, `EnterpriseReviewWorkspacePage` (cleanup candidate, separate task).
- **IC-3** Branch `IDP-<ID>`, commit `<ID>: <summary>`, PR per `.agent/pr-templates/`.
- **IC-4** Minimal diff; no formatting sweeps; refactor only code introduced for the current task.
- **IC-5** Do not hard-code assignment behavior; integrate reviewer lookup through the `ReviewerLookupProvider` abstraction only.

# Architecture Decisions

All decisions D01–D12 plus the component decisions are LOCKED in `S-004R-Client-Architecture-Lock.md` Section 2 and Section 5. This leaf restates none of them as new decisions.

# Backlog References

- `S-004R-DEP-001` Reviewer Directory API Dependency — Medium — blocks assignment/reassignment enhancements only (`.agent/backlog/items/S-004R-DEP-001.md`).
- `.agent/plans/S-004R-Client-Backlog.md` — 14 work packages with priority, risk and dependencies.

# Implementation Plan References

- `.agent/plans/S-004R-Client-Implementation-Plan.md` — package scope, acceptance criteria, dependency graph, testing, validation, roadmap, risks.
- `.agent/plans/S-004R-Client-Feature-Decomposition.md` — F01–F20 feature map to work packages.

# Traceability References

| Leaf section | Source |
|---|---|
| Overview, R1–R10 | `S-004R-Enterprise-Review-Experience.md` Sections 1–24 |
| AC-1..AC-7, IC-1, IC-2 | `S-004R-Client-Architecture-Lock.md` Sections 2, 5 |
| R6, SR-2 | Approved reviewer assignment strategy (Lock Section 9) + `S-004R-DEP-001` |
| Work packages | `S-004R-Client-Implementation-Plan.md` Section 1 |

Every requirement, constraint and decision above is cited from an approved source; nothing is added, removed or altered.

# Rule-based review (FR-7D.7)

- The review panel lists failing Error rules under "Rule Errors" and Warning rules under "Rule Warnings". Only errors mark a field and count towards "fields to fix". When the schema turns off "Highlight failed fields", errors are listed but no field is marked.
- Layout (interim, until the product-wide design): "Rule Errors" and "Rule Warnings" are separate cards with a coloured edge, an icon and a count. Each item shows the reviewer message, with the field name below it as a link to the field. The Approve dialog follows the admin Invite user dialog: title, note, document card, two-column summary, the same Rule Errors and Rule Warnings cards, labelled text areas and Cancel and Approve at the bottom right.
- Edits are re-checked on the server (`POST /reviews/{id}/validate`) 400 ms after the reviewer stops typing, so fixing a value clears its issue before saving. Nothing is saved.
- The Approve dialog lists failing Error rules. Without `Review.Override` the reviewer cannot approve until the values are fixed. With it, an Override Reason is required and is sent as `overrideReason`. The server records it in the audit trail. Warnings are listed and never block.
- When the server refuses an approval (422 `ValidationRulesFailed`), its `ruleIssues` are shown in the dialog.
- Rules are re-checked when the reviewer finishes a value (focus leaves the field, or Enter), not on every keystroke. A rule that now passes disappears.
- Not evaluated: when a rule's field was not extracted (issue `evaluation: 'notEvaluated'`), the rule is not shown to the reviewer at all: no message, no card, no count, no block. This follows ABBYY: a rule cannot run without its field, and a field appears only if it is in the schema.
- Multi-field rules: an issue may carry `relatedFields`. Its message shows on every involved field, and the list links to each.
- A rule issue that names no field on the form and none in the schema is a schema design problem and is not shown to reviewers (the schema designer is warned when the schema is saved: server side). 
- Server contract (additive, optional): `evaluation` and `relatedFields` on each validation issue.

# Implementation Log

| Task | Date | Change | Gates |
|---|---|---|---|
| IDP-1003 | 2026-12-01 | R-ABBYY structured data form: tables, groups, multiple-items fields, column hiding and menu, required markers, rule-error list, Next error, arrow-key grid navigation | See PR |
| IDP-1004 | 2026-12-01 | Review pane: schema fields only, unextracted optional fields hidden, table cells as flat cards with table and row, no grid or column menu, viewer highlights only shown fields | See PR |
| IDP-1008 | 2026-12-02 | Pinned package version in the review header; document label on matched fields | See PR |
| IDP-RULES | 2026-12-03 | FR-7D.7: errors and warnings listed apart; highlightFailedFields honoured; live re-validation through POST /validate; approve gate with override reason and `Review.Override` permission; 422 ruleIssues shown. New `ruleBasedReview.test.tsx` 5/5; permission test updated to seven permissions; tsc clean; full vitest 1226/1227 (the one failure, `inputResizeGuard.test.tsx`, also fails on the base commit); `npm run build` PASS; lint NOT RUN (no ESLint config) |
| IDP-RULES | 2026-12-03 | Rule Errors / Rule Warnings cards in the review panel; Approve dialog restyled like the Invite user dialog | review-workspace tests 438/438 PASS |
| IDP-RULEVAL | 2026-12-04 | Rule validation behaviour: commit-time re-check, Not Evaluated card, multi-field messages, hidden unknown-field issues, empty card for not-extracted schema field named by a rule. ruleBasedReview.test.tsx extended; tsc clean; review-workspace vitest 444/444 | See PR |
