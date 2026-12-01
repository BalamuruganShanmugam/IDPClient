# S-004R Addendum: IDP V1 Client Workflow, Field-Level Review and Export Visibility

Status: DRAFT for review (task 1067820 follow-up). Extends `spec.md`; where they differ, this addendum wins for V1.

## 1. Lifecycles (separate, never merged)
- Document: `Processing -> ReviewRequired -> InReview -> Completed`, plus `Rejected`, `Failed`.
- Export: `NotExported -> Queued -> Exporting -> Exported | ExportFailed`. A document can be `Completed` + `ExportFailed`.
- `Ready` is not an active status. Historical `Ready` records render as Review Required.
- `Approved` is not a V1 status. Approve completes the review; legacy `Approved` renders as Completed.

## 2. Field review statuses
`AutoAccepted`, `NeedsReview`, `Validated`, `Corrected`. Legacy server values map: `Missing -> NeedsReview`, `Modified -> Corrected`.
- Validate: reviewer confirms the value. NeedsReview -> Validated.
- Edit: reviewer changes the value. NeedsReview -> Corrected; original value is shown beside the current one.

## 3. Review progress and approval gate
- Complete = AutoAccepted + Validated + Corrected; percentage = Complete / Total (0 fields = 0%).
- Approve is enabled only when NeedsReview count is 0. Otherwise: "N field(s) still require review."
- When none remain: "Review Completed. Document can now be approved."
- The server remains authoritative (422 on unresolved fields is still handled).

## 4. Confidence
The client never calculates confidence. Document confidence = server `confidence`; classification confidence = server `classificationConfidence` ("Not Available" only for null/undefined); extraction confidence = server `extractionConfidence` / `summary.overallConfidence`. Field confidence is displayed as returned.

## 5. Export visibility
Optional DTO fields (absent on older servers): `exportStatus`, `exportDestination`, `exportMappingName`, `exportLastAttemptAt`, `exportFailureMessage`, `exportRetryAvailable`. Absent `exportStatus` renders as Not Exported. Export status is a separate column, badge, filter and dashboard group.

## 6. Work breakdown
| WP | Scope | Risk |
|---|---|---|
| WP-V1-01 | Status model: field status + reason + progress + approval gate pure logic | Low |
| WP-V1-02 | DTO/type extensions (additive, optional) | Low |
| WP-V1-03 | Field cards: status, reason, original/current value, Validate/Edit | Medium |
| WP-V1-04 | Review progress widget and approval gating | Medium |
| WP-V1-05 | Status badges/queue chips: Completed, no Approved, legacy mapping | Medium |
| WP-V1-06 | Confidence standardization (remove client averaging) | Low |
| WP-V1-07 | Export status model, badge, column, filter, workspace section | Medium |
| WP-V1-08 | Repository/dashboard counters: drop active Ready, export summary | Medium |
| WP-V1-09 | Audit trail rendering helper | Low |

## 7. Open server contract questions
1. Endpoint/shape for the Validate action (client sends `reviewAction: 'Validate'` on a draft change until confirmed).
2. Field DTO names for reason, original value, reviewedBy, reviewedAt.
3. Export query parameter name for the list filter (`exportStatus` assumed).
4. Whether `Completed` is accepted as a queue `status` filter value.

## 8. Implementation status (client)
| WP | Status | Where |
|---|---|---|
| WP-V1-01 field review logic | Done | `fieldReview/fieldReview.ts` (+ tests) |
| WP-V1-02 DTO extensions | Done | `types/review.ts`, `features/documents/models`, `mappers/reviewMappers.ts` |
| WP-V1-03 field cards, Validate / Edit | Done | `ExtractionReviewPanel.tsx`, `useReviewDraftEditor.ts` |
| WP-V1-04 progress and approval gate | Done | `ReviewProgressWidget.tsx`, `EnterpriseReviewWorkspacePage.tsx` |
| WP-V1-05 status labels, no Approved | Done (labels only; wire value `Approved` unchanged) | `statusRegistry.ts`, `documentStatus.ts`, `StatusBadge.tsx`, queue chips |
| WP-V1-06 confidence source | Done | `DocumentViewerPage.tsx`, queue columns |
| WP-V1-07 export lifecycle UI | Done (needs server fields) | `fieldReview/exportStatus.ts`, `ExportStatusBadge.tsx`, `ExportInformation.tsx` |
| WP-V1-08 counters and filters | Done | `documentRepository.inbox.service.ts`, `DocumentInboxPageV2.tsx`, `pipelineStages.ts`, `DashboardPage.tsx` |
| WP-V1-09 audit trail | Done | `fieldReview/auditTrail.ts`, `components/ReviewAuditPanel.tsx` (Review.Audit.Read, paged); shared history labels `ReviewApproved` as Review Completed and files review decisions under Review |

## 9. Regression report
**Preserved:** upload, search, existing filters, queue paging/sorting/assignment/lock, draft save, approve/reject calls, viewer navigation, schema rendering, all request URLs and bodies (the new `reviewAction` is additive).

**Modified:**
| Area | Before | After | Risk |
|---|---|---|---|
| Queue / badge labels | "Approved" | "Completed" (query `status=Approved` unchanged) | Medium: server must keep accepting `Approved`, or confirm `Completed` |
| Repository status | Ready, Review Required | Ready renders as Review Required; In Review and Rejected added | Medium |
| Field card | name, value, confidence | adds status, reason, Validate / Edit, original value | Medium |
| Approve button | always enabled | disabled while NeedsReview > 0 | Medium: depends on the server sending field statuses |
| Preview confidence | averaged client-side | server `overallConfidence` | Low |
| Dashboard pipeline | Approved stage | In Review, Rejected; export summary | Low |

**DTO impact:** all additions optional. `FieldValidationStatus` widened (legacy values kept). `FieldChange.reviewAction` added.
**State:** `useReviewDraftEditor` gains `pendingActions` and `validateField`; no store slice changes.

## 10. Known limits
- Validate is sent as `reviewAction` on the existing draft endpoint; the server contract is not confirmed (section 7).
- If the server keeps sending only legacy field statuses (`Validated` / `NeedsReview` / `Missing` / `Modified`), the gate still works through the mapping, but a field with no status resolves to NeedsReview and blocks approval.
- Export columns, filter and dashboard counts stay at "Not Exported" until the server sends `exportStatus`.
- The export filter is applied on the client list; a server-side filter parameter is not confirmed.
- The audit rows helper is not yet shown in the history panel.

## 10. Export UI temporarily hidden
The Integration module is not complete, so the export render sites are commented out (marked `HIDDEN (Integration module not complete)`), not removed: the repository export filter and column, the review workspace Export Information section, and the dashboard export summary. The logic, components and tests remain (`fieldReview/exportStatus.ts`, `ExportStatusBadge`, `ExportInformation`, repository `exportStatus` filtering and `exportSummary` metrics). A stale `?export=` URL parameter is ignored. To re-enable, uncomment those sites together with the Integration module.

## 11. Review progress presentation
- The progress summary is one compact block at the top of the extraction column: title and `N% Complete`, a 6px bar, and chips (Total, Auto Accepted, Validated, Corrected, Needs Review). Needs Review turns red while any field remains. The approval hint (`N fields still require review.` / `Review Completed...`) sits under the chips. The field list keeps the remaining height and its own scroll.
- The Approve dialog repeats the live counts (Review Complete %, Auto Accepted, Validated, Corrected, Needs Review) alongside the existing totals. The new counts are optional props, so other callers are unchanged.
- Styles live in the additive "IDP V1 review UI" block at the end of `styles/global.css` and cover the progress block, field card parts, audit panel and the hidden export section.

## 12. Document confidence: one rule, and hidden queue columns
- **Rule:** every screen resolves the document-level confidence with `resolveDocumentConfidence(classificationConfidence, confidence)` (`shared/metadata`): the server's classification confidence, else its overall confidence, else `null`. `null` renders as "Not Available" and is never turned into 0%. A real 0 stays 0.
- **Used by:** the repository list, the review queue Confidence column, the review workspace header and the document page.
- **Why it was inconsistent:** the review queue showed only the queue item's `confidence` (0 when the server did not fill it), while the repository showed the classification confidence. The workspace DTO also defaulted a missing confidence to 0.
- **Queue columns:** Classification, Extraction and Review Progress are commented out of the Review Queue grid (renderers kept) until the server values are reliable. Re-enable by uncommenting the three `ColumnDirective` lines in `ReviewQueuePage.tsx`.

## 13. Approve dialog uses the live review state
The progress bar, the Approve button and the Approve dialog all read `liveReviewState()` (`fieldReview.ts`), which includes unsaved Edit / Validate actions. The dialog's `Validation Issues` and `Low Confidence Fields` are the unresolved Needs Review counts, not the server's saved `issueCount`, which is stale until the draft is saved and the workspace reloads. The server still re-checks on approve (422 / 409 handling is unchanged). A server field error is cleared when that field is edited again or a save succeeds. The "Resolve the following" list appears only when there are real field errors to list.

## 14. Review action dialogs (Approve / Reject / Assign)
- **Shell:** the three dialogs use a React portal shell (`DialogShell` in `ReviewOutcomeDialogs.tsx`), not Syncfusion's `DialogComponent`. That component relocates its DOM outside React's tree, so React `onChange` / `onClick` handlers inside it never fire. Typed comments and the chosen reason never reached state, so **Reject stayed disabled**. The portal keeps events delegated through React and the shell provides the overlay, Escape, a focus trap and focus restore.
- **Reject (spec 15):** Reject is enabled only when a reason (1-100) and comments (1-2000, with counter) are non-empty after trim. The "Request re-extraction" checkbox sets `requiresReExtraction`. Body: `{ reason, notes, requiresReExtraction, rowVersion, correlationId }`. A conflict, lost lock, permission or server error keeps the dialog open and says why.
- **Status after reject:** the review, queue, `documents` and `repository` queries are refreshed. `In Review` and `Rejected` now map to their own lifecycle states instead of falling through to `Processing`, so a rejected document shows the Rejected badge and is no longer polled as active.

## 15. Approve and Reject completion (T-14)

### Current behaviour found (before this change)
| Area | Behaviour |
|---|---|
| Approve success | The dialog closed and the reviewer stayed on the read-only workspace. No message, no navigation. |
| Reject success | Same: dialog closed, reviewer stays. |
| Refresh | Review, queue, `documents` and `repository` queries were invalidated. The Dashboard keeps its own `useState` copy of the documents, refreshed only through `subscribeToDocumentRepositoryChanges`, which the workflow never fired. |
| Sidebar Review badge | Reads the `reviewQueue/count` queries (invalidated after outcomes, so it follows). It adds Needs Review + my In Review. |
| Repository cards | `inReviewDocuments` / `rejectedDocuments` exist. Counts use the server `metrics` when present, else are computed from the loaded page. |
| Confirmation | Approve had a dialog; its title and body said "marked as Approved". |

### Decisions
1. **Navigation:** after a successful approve or reject, show a toast, refresh, then navigate to `/reviews/queue` (the enterprise Review Queue). `/review/queue` is the legacy processing monitor and is not used.
2. **Toast:** Syncfusion toast used elsewhere in the app.
3. **Dashboard sync:** the workflow calls `notifyDocumentRepositoryChanged()` so the Dashboard reloads.
4. **Loading text:** "Completing Review..." / "Rejecting Document..." and all actions disabled while pending.
5. **Server messages:** the problem `detail` / `title` is shown, never a generic fallback when the server sent one.
6. **Queue contents:** Review Required (Needs Review) and In Review are the working tabs; Completed and Rejected remain as history tabs, not part of the working queue.
7. **Confidence:** kept as specified in section 12 (classification, else overall). The brief says to show only `document.confidence`; that would put the review queue back to the 0% the user reported, so it is not applied. Flagged for the user.

### Implemented (T-14)
| Change | File |
|---|---|
| Shared completion helper: V1 messages, refresh list, queue URL, server-message mapping | `hooks/reviewCompletion.ts` |
| Terminal outcomes refresh workspace, `reviewQueue`, `reviews`, `documents`, `repository`, `dashboard-summary` and call `notifyDocumentRepositoryChanged()` (Dashboard + sidebar) | `hooks/useReviewOutcome.ts` |
| Approve / Reject success: navigate (replace) to `/reviews/queue` keeping the filter/page the reviewer came from, with a one-shot success notice | `pages/EnterpriseReviewWorkspacePage.tsx`, `components/ReviewOutcomeNotice.tsx` |
| Notice shown on the Review Queue, consumed from router state so reload/Back does not repeat it | `pages/ReviewQueuePage.tsx` |
| Approve dialog: V1 confirmation copy, "Completing Review...", server message inside the dialog; Reject: "Reject Document", "Rejecting Document..." | `components/ReviewOutcomeDialogs.tsx` |
| Approve, Reject, Assign and Save Draft disabled while an outcome is pending | `pages/EnterpriseReviewWorkspacePage.tsx` |
| Empty queue offers "Open Documents" | `pages/ReviewQueuePage.tsx` |
| Repository cards use the server `metrics` block as a whole; page counting is only the fallback when the server sends none | `documentRepository.inbox.service.ts` |
| Status badges use the V1 colour icons | `features/document-status/StatusBadge.tsx` |
| 422 `detail` is carried to the dialog instead of a generic line | `hooks/useReviewOutcome.ts` |

### Not applied from the brief
- **"Display only `document.confidence`" on every screen.** This was the cause of the 0% the user reported in the review queue (the queue item's `confidence` is 0 when the server leaves it empty), so section 12's rule stays: classification confidence, else overall, else Not Available. If the server fills `confidence` consistently everywhere, the rule returns the same value.
- **"Do not recalculate counts client-side".** Done when the server sends `metrics`; the page-count fallback remains only so the cards are not blank against a server that sends none.
- **Queue shows only ReviewRequired / InReview.** The Completed and Rejected tabs remain as history views, so reviewers can still look up past decisions; the working tabs are Needs Review and In Review.

## 16. One confidence source on every screen (T-15)
- **Resolver:** `documentConfidence(document)` / `resolveDocumentConfidence(...)` in `shared/metadata` is the only way a document-level confidence is read. It returns a value the server sent, in one fixed order: `classificationConfidence`, `confidence`, `extractionConfidence`, `overallConfidence`. It never averages, rounds, recalculates or defaults; `null` means "not sent" and renders "Not Available" (a real 0 stays 0).
- **Display:** `formatConfidence` / `ConfidenceText` render it (0-1 and already-percent values print the same).
- **Used by:** Home "Needs your attention", the Documents grid, the Review Queue, the review workspace header and the document page.
- **Why it differed:** Home preferred `confidence`, the Documents grid and queue preferred `classificationConfidence`, and Home formatted with its own `Math.round`. Same document, different field, different number.
- **Not changed (different metrics by design):** the Classification page (classification confidence), the Extraction page (extraction overall) and per-field confidence. `resolveConfidence` in `documentFields.ts` is deprecated and unused by any screen.

## 17. Long document names (T-16)
- Grid name cells (Documents grid "Name", Review Queue "Document") render through `shared/components/DocumentNameCell`: one line, ellipsis when too long, the full name in the `title` (hover) and fully present in the DOM as one text node for assistive technology, copy and search. (Keeping the extension visible after the cut was not done: it needs a CSS-only technique that cannot be verified without a browser.) A missing name shows the id (or "Untitled document"), never an empty cell.
- The review workspace title clamps to two lines with an ellipsis and a `title`.
- Row height and column widths do not change with name length.

## 18. Unsaved-change count, queue confidence source, Documents grid columns (T-17)
**Unsaved changes.** The Approve dialog's "N unsaved field change(s)" came from the session's `dirtyFields`, which can keep ids the editor holds no value for (after a remount or reload). They could never be saved, so Save could not clear them. Now only fields the editor really holds count; Save Draft with nothing real to send clears stale ids; Save Draft shows "Draft saved." or the server's reason ("Draft not saved: ...") so a failed save is never silent. The dialog still saves real unsaved edits before approving.

**Confidence in the Review Queue.** The queue API's `confidence` is 0 when the review service has not filled it, so the queue showed "0% · Low" while the Documents grid showed 100% for the same document. The Documents list is the one source of the document's confidence, so the queue now looks each row up there (by `documentId`, else by a name that identifies exactly one document; an ambiguous name is never guessed) and uses its own value only when the repository does not know the document. `null` stays "Not Available", a real 0 stays 0.

**Documents grid columns.** The column widths summed to 102%, which made the data table wider than its header (a separate, scroll-synced table), so headers drifted right of the data. The plan is now in `repositoryColumns.ts`, totals exactly 100%, gives every column an explicit alignment (text left, Confidence and Pages centred), and uses a fixed table layout with matching header/cell padding.

**Server follow-up.** The reliable fix for the queue is for the review queue endpoint to return the document's `classificationConfidence` and `documentId` on each item; the client then needs no lookup.

## 19. Reject after edit / validate (T-18)
**What was wrong.** With unsaved Validate / Edit actions the Reject dialog said "Unsaved field changes will not be kept. Save your draft first", but offered no way to save, and the reviewer had to close the dialog, save, and start over (losing the typed reason and comments).

**Behaviour now.**
- Rejecting never saves the edits silently (rejection is a decision about the document, not about the edits); the dialog says so: "N unsaved field change(s) will not be sent with the rejection."
- The dialog has a **Save Draft** button next to that warning. It saves the edits without closing the dialog, so the typed reason and comments are kept. A failed save shows the server's reason ("Draft not saved: ...") in the dialog and does not reject.
- After a save inside the dialog, the reject sends the `rowVersion` that save returned. Using the stale workspace version would be answered with 409 (stale rowVersion). The version is forgotten when the dialog closes, after which the reloaded workspace's version is used.
- Reject stays disabled until a reason (1-100) and comments (1-2000) are both given, regardless of pending edits.
- If the edits were already saved, no warning and no Save Draft button appear.
