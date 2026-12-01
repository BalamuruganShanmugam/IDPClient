# M1-R2 governance register

This file closes the client-owned findings from the M1 validation and the M1-R1 remediation. Evidence labelled "user-provided" comes from the contract text supplied in the M1-R2 request. I could not open the C# DTO source, so none of it is checked against source code.

## 1. Server contract verification matrix

| Client field | Server evidence | Result |
|---|---|---|
| `documentType` | `DocumentRepositoryDto.DocumentType` | CONFIRMED BY USER-PROVIDED CONTRACT |
| `classificationConfidence` | `DocumentRepositoryDto.Confidence` and `ReviewQueueItemDto.Confidence` | Mapped equivalent field. The server name is `confidence`. The spec calls it classification confidence. Whether both mean the same value is assumed from the spec, not confirmed. |
| `schemaName` | `DocumentRepositoryDto.SchemaName` | CONFIRMED BY USER-PROVIDED CONTRACT |
| `documentStatus` | `DocumentRepositoryDto.DocumentStatus` | CONFIRMED BY USER-PROVIDED CONTRACT |
| `schemaVersion` | no DTO evidence supplied | Pending server DTO |

## 2. Contract coverage register

| DTO | Status |
|---|---|
| Repository (`DocumentRepositoryDto`) | Confirmed (user-provided), except `schemaVersion` |
| Workspace (`DocumentReviewWorkspaceDto`) | Confirmed (user-provided). Only the existence of the classification, metadata, lifecycle and viewer surfaces was supplied. Field names were not. |
| Workspace viewer (`ReviewWorkspaceViewerDto`) | Confirmed (user-provided), same limit |
| Review queue (`ReviewQueueItemDto`) | Partial. It has `confidence` and `reviewStatus` only. |
| Viewer DTO | Unverified |
| History DTO | Unverified |

## 3. Metadata contract alignment (status)

- Wire field: `documentStatus`. Foundation field: `lifecycleStatus` (decision D-CLIENT-002, no rename).
- The foundation passes the server string through unchanged. `formatLifecycleStatus` only trims it or shows `—`.
- No consumer maps `documentStatus` into `lifecycleStatus` yet. The mapping is a plain copy and belongs to the first consumer that shows it (WP-S005R-04 and later). It must not translate values.

Vocabularies, kept separate:

| Field | Values | Used for |
|---|---|---|
| Document status (`documentStatus`, foundation `lifecycleStatus`) | Uploaded, Processing, Ready, ReviewRequired, Completed, Failed, Archived | Document lifecycle |
| Review status (`reviewStatus`) | NeedsReview, Assigned, InReview, Approved, Rejected | Review queue rows |

Rule: `reviewStatus` is never shown or stored as a document status. In the client the queue's status column reads `reviewStatus` only.

Known mismatch: the client type `DocumentLifecycleStatus` also lists `Queued` and the legacy `Review Required`, which are not in the foundation list. The foundation accepts any string, so nothing breaks. Which list is right is a server question (see S005R-SERVER-FOLLOWUP-02).

## 4. Placeholder standard (decision D-CLIENT-003)

| Field | Old | New |
|---|---|---|
| Document type | `—` | `—` |
| Schema name | `—` | `—` |
| Schema version | `Default` | `—` |
| Status | `—` | `—` |
| Confidence | `Not Available` | `Not Available` |

Changed:

- Code: `metadataFormatter.ts` (removed `VERSION_DEFAULT`).
- Tests: `metadataFormatter.test.ts`, `documentRepository.inbox.service.test.ts`, `ReviewQueueMetadata.test.tsx`. I changed these first and saw 7 failures, then changed the formatter.
- Specs: `spec.md` (F2, AC-8.1), `WP-S005R-01`, `client-specification.md` section 15.4.

Accessibility: a missing version uses the existing `MetadataText` support. The dash is hidden and "Schema version not available" is read out. The queue test asserts it.

## 5. Known failure ownership register

| ID | Test | Classification | Owner | Resolution path |
|---|---|---|---|---|
| BASELINE-001 | `DocumentWorkspacePage` error state with Retry and Download Original | Known Baseline (fails before WP-S005R-01) | Review Workspace Team | Find why the Download Original link is missing in the error state. Cause not yet found. |
| BASELINE-002 | `wp-spec4` protected files | Known Baseline | Repository Team | `ExtractionViewerPage.tsx` was changed in commit `7197c4b9`, before this program. Update the protected-path list or revert the file. |
| BASELINE-003 | `wp05-07` queue-to-workspace flow | Resolved in M1-R1 | Metadata Foundation Team | The queue fixture lacked `documentType`. Fixed in the fixture. |

## 6. S-004R compatibility of the Version column

S-004R F1 lists the queue grid columns as `{id, name, reason, issues, confidencePct, status, updatedAt, assignee, isLocked}`. It has no document type, schema name or schema version columns. These three columns, added by WP-S005R-03, are additive under S-005R. S-004R does not forbid extra columns, and the existing column tests still pass. This is a judgment from reading the spec, so S-004R's owner should confirm it. The layout was not checked in a browser.

## 7. Lint waiver

WAIVER-001. Requirement: lint validation (AC-8.5). Reason: the repository has no ESLint config, no `lint` script and no ESLint package. Replacement checks: build, type check, unit tests and component tests. Disposition: accepted technical debt, tracked as TECH-001 (client lint foundation). The waiver needs sign-off from whoever owns the S-005R spec.

## 8. Manual accessibility plan

Status: manual accessibility validation required. Not run.

1. Keyboard: open the Review Queue. Press Tab from the page header. Confirm focus reaches the tabs, filters, grid rows and pager in order, and that nothing traps focus.
2. NVDA (Windows, Firefox or Chrome): move through a row with Ctrl+Alt+Arrow keys. For a row with a missing type, schema and version, confirm NVDA says "Document type not available", "Schema name not available" and "Schema version not available", and does not say "dash".
3. VoiceOver (macOS, Safari): use VO+Arrow keys through the same row and confirm the same three phrases.
4. Confidence: confirm a value reads as "Classification confidence 62 percent" and a missing one as "Classification confidence not available".
5. Repeat on the Repository grid.

Record each result (pass or fail, tester, date) here.

## 9. Server dependency register

| ID | Owner | Severity | Status | Blocking | Affects |
|---|---|---|---|---|---|
| S005R-SERVER-FOLLOWUP-01 | Server Team | Medium | Open | No | WP-S005R-03, 04, 05, 06 |

Gap: `ReviewQueueItemDto` has no `DocumentType`, `SchemaName` or `SchemaVersion`. Until the server adds them, queue rows show `—` for these fields. The client does not work around this.

| S005R-SERVER-FOLLOWUP-02 | Server Team | Low | Open | No | Confirm the document status vocabulary, and that `Confidence` is the classification confidence. |

## 10. Technical debt

| ID | Item | Disposition |
|---|---|---|
| TECH-001 | Client lint foundation | Deferred, accepted (WAIVER-001) |
| TECH-002 | Automated accessibility checks (an axe library) | Deferred. Not installed in this milestone. |
| TECH-003 | Two `tsbuildinfo` files are tracked by git although `.gitignore` lists them | Housekeeping. Not changed. |
