# Bold IDP - Client Specification

Status: Draft, reflects the client code on branch `bc/32158e21-idp-review-module`.
Scope: the web client only. Server behaviour is taken from the server OpenAPI file and the server gap-analysis report; anything not confirmed there is marked as an assumption.

Related specs: `openspec/specs/review-experience/S-004R/spec.md`, `openspec/specs/schema-management/S-005R/spec.md`.

---

## 1. Purpose

Bold IDP (Intelligent Document Processing) lets users upload documents, have them classified and extracted by the server, review and correct the extracted fields, then approve or reject the result. Schema packages define what is extracted and how it is validated and exported.

## 2. Architecture decisions

| ID | Decision |
|---|---|
| D1 | Rejected is a real document status. Server work is pending; the client does not derive it. |
| D2 | Validation (and schema/mapping) use a client-to-server translation layer. |
| D3 | Confidence shown in the UI uses a 0-100 scale (the server returns 0-1). |
| D4 | The aggregate Review API (`/reviews/...`) is the primary review workflow. |
| D5 | Classification is hybrid: classification fields plus keywords/regex. |

## 3. End-to-end workflow

```mermaid
flowchart TD
    A[Schema package<br/>Schema, Classifier, Validation, Export Mapping] -.configures.-> C
    U[Upload<br/>PDF, JPG, PNG] --> Q[Queued]
    Q --> P[Processing<br/>OCR]
    P --> C[Classification]
    C --> X[Extraction]
    X --> V[Validation<br/>rules saved; server execution not yet active]
    V --> R{Review required?}
    R -- No --> D[Completed]
    R -- Yes --> RR[Review Required<br/>Review Queue: Needs Review]
    RR --> IR[In Review<br/>locked by reviewer]
    IR --> AP{Decision}
    AP -- Approve --> APP[Approved<br/>Repository: Completed]
    AP -- Reject --> REJ[Rejected<br/>Repository: shows API value<br/>Rejected pending server]
    APP --> EM[Export Mapping<br/>Custom API]
    P -. error .-> F[Failed]
    C -. error .-> F
    X -. error .-> F
```

### 3.1 Review state machine

```mermaid
stateDiagram-v2
    [*] --> NeedsReview
    NeedsReview --> InReview: open / lock / assign
    InReview --> InReview: save draft
    InReview --> Approved: Approve
    InReview --> Rejected: Reject
    Approved --> [*]
    Rejected --> [*]
```

### 3.2 Approve / Reject sequence

```mermaid
sequenceDiagram
    actor Reviewer
    participant UI as Review Workspace
    participant API as Server /reviews/{id}
    Reviewer->>UI: Open document from Review Queue
    UI->>API: POST lock, GET workspace
    API-->>UI: review, summary, viewer, fields, rowVersion
    Reviewer->>UI: Edit fields, Save Draft
    UI->>API: POST draft
    Reviewer->>UI: Approve or Reject
    UI->>UI: Dialog (summary, comments or reason)
    UI->>API: POST approve {notes, rowVersion, correlationId}
    UI->>API: POST reject {reason, notes, requiresReExtraction, rowVersion, correlationId}
    API-->>UI: reviewStatus Approved or Rejected
    UI->>UI: Invalidate workspace and queue queries
```

## 4. Navigation and routes

| Area | Route |
|---|---|
| Login / session | `/login`, `/session-expired` |
| Dashboard / Analytics | `/dashboard`, `/analytics` |
| Upload | `/documents/upload` (`/upload` redirects here) |
| Repository | `/documents/repository` |
| Document workspace | `/documents/:documentId`, `/documents/:documentId/viewer`, `/status`, `/extraction`, `/review` |
| Processing | `/processing/ocr`, `/processing/classification/:documentId`, `/processing/validation`, `/processing/extraction` |
| Review queue (enterprise) | `/reviews/queue` |
| Review workspace (enterprise) | `/reviews/:reviewId/workspace` |
| Legacy review | `/review/queue`, `/review/workbench`, `/review/approvals` (kept unchanged) |
| Schema administration | `/admin/schemas`, `/admin/schemas/:packageId` |
| Other admin | `/admin`, `/admin/users`, `/admin/roles`, `/admin/organizations`, `/admin/audit`, `/admin/settings` (placeholders) |
| Integrations / Monitor | `/integrations`, `/monitor` |

Schema package editor navigation shows exactly: Schema, Classifier, Validation, Export Mapping. Documentation and Test Assets are not exposed in the editor.

## 5. Upload

- Supported formats: PDF, JPG, PNG. Maximum file size 50 MB. Single file at a time.
- DOCX and TIFF are intentionally hidden until verified. Re-enable by restoring the entries in `UploadPage.tsx`, `DashboardPage.tsx` and the MIME allow-list in `services/upload.service.ts`.
- Validation is client-side (type, non-empty, size) before the request.
- After upload the repository is refreshed; the document starts as Queued.

## 6. Schema package management

Schema is the source of truth: Classifier, Validation and Export Mapping rows are derived from `schema.fields`.

### 6.1 Schema
- Field: name, display name, type, required, description/hint.
- Types: string, number, currency, date, boolean, address, array, object, table. Legacy integer/decimal/money/enum are normalised on load.
- Wire format: the editor uses `type`/`hint`; the server contract uses `dataType`/`hints`. `schemaContractTranslator` converts at the API boundary.

### 6.2 Classifier
- Contract: `minimumMatchScore` (50-100, default 70), `autoAssignSchema`, `classificationFields[{fieldName, enabled, weight}]`.
- Weights: High, Medium, Low. At least one field must be enabled.
- Hybrid per D5: keywords/regex are part of the server classifier model; the field editor exposes classification fields only.

### 6.3 Validation
- Rule types in the editor: None, Regex, Number, Date, Length, List, plus a per-field Required flag and confidence threshold.
- Wire format: server expects an array of `{ruleType, parameters, severity, enabled, ...}`; `validationRuleTranslator` converts and keeps the original row in `parameters.client` for lossless round trips.
- Regex, Length and Number map to `pattern`, `minLength/maxLength`, `minValue/maxValue/range`. List and Date are sent as `custom` rules (assumption; server enum has no list/date type).
- Review Settings (Require Manual Review, Highlight Failed Fields, Block Export) have no server field and are not persisted.
- The UI states that rules are saved but not yet executed by the server. It must not imply enforcement.

### 6.4 Export mapping
- Destination: Custom API. Fields: endpoint URL (http/https), method POST, per-field mapping (API property name, transform, required, default value).
- Transform mapping: None to `none`, DateISO to `dateISO`, Number to `numberFormat`, Currency to `currency`, Uppercase to `uppercase`, Lowercase to `lowercase`, Trim to `trim`.

## 7. Repository

Statuses shown: Processing, Ready, Review Required, Completed, Failed. A Rejected repository status and summary card are planned (D1) and appear only when the server returns them. The client shows whatever status the API returns.

## 8. Review

### 8.1 Queue
Filters: Needs Review, In Review, Approved, Rejected, My Work. Counts come from `/reviews/stats`. Columns include validation status and confidence.

### 8.2 Workspace
Document viewer (uses `viewer.documentUrl`, content type from the server), extraction fields with confidence and validation status, activity timeline, lock banner, and toolbar actions: Save Draft, Approve, Reject, Assign. No other actions exist.

### 8.3 Approve dialog
- Shows document name, review status and a validation summary: total, validated, modified, low confidence, issues.
- Validated, modified and issue counts come from the server `summary`; modified is the larger of the server count and unsaved edits. Low confidence is computed on the client (threshold 80 on the 0-100 scale; to be centralised).
- Optional comments, max 1000 characters, sent as `notes`.
- Approve is disabled, with the message "This document contains validation issues and cannot be approved.", when issues are greater than 0 or field errors exist.

### 8.4 Reject dialog
- Shows document name, required Reason, required Comments (1-1000 characters).
- Reasons: Validation Failure, Incorrect Extraction, Incorrect Classification, Low Confidence Extraction, Poor Document Quality, Missing Information, Duplicate Document, Other.
- Reject is enabled only when a reason and comments are present. Sent as `reason` and `notes`.
- Error text: "Comments are required when rejecting a document."

### 8.5 Outcomes
- Approve: review becomes Approved; repository becomes Completed. Queue counters: Approved +1, In Review -1.
- Reject: review becomes Rejected. Repository currently stays as the server returns it until Rejected is added (D1). Queue counters: Rejected +1, In Review -1.
- Counters refresh by invalidating the workspace and queue queries.
- Audit: the server records user, timestamp and comment (approve) or reason and comments (reject); the client shows them in the activity timeline.

### 8.6 Explicitly out of scope
Approval queue, multi-level approval, return to review, submit for approval, escalate, reopen, export workflow, notifications.

## 9. Client-server contract summary

| Feature | Endpoint (under `/api/v{version}`) | Client note |
|---|---|---|
| Review workspace | `GET /reviews/{id}/workspace` | summary, viewer, fields, rowVersion |
| Approve | `POST /reviews/{id}/approve` | `notes`, `modifiedFields`, `rowVersion`, `correlationId` |
| Reject | `POST /reviews/{id}/reject` | `reason`, `notes`, `requiresReExtraction`, `rowVersion`, `correlationId` |
| Review queue / stats | `GET /reviews`, `GET /reviews/stats` | statuses NeedsReview, InReview, Approved, Rejected |
| Schema package | `GET /schema-packages/{id}` | artifacts read from the package DTO |
| Save artifacts | `PUT /schema-packages/{id}/schema|classifier|validation|mapping` | If-Match ETag; translators applied |
| Repository | `GET /documents/repository` | |

## 10. Known gaps and open items

| Item | Status |
|---|---|
| Rejected repository status and counter | Blocked by server (D1) |
| Server-side validation rule execution | Blocked by server |
| `isModified` per field in the workspace | Blocked by server; client uses summary and local edits |
| Low-confidence threshold | Hard-coded 80; centralise or take from the server |
| List/Date validation parameters | Client-chosen; confirm with server |
| Review Settings persistence | No server field |
| Image-to-PDF viewer flags | Server has `contentType` only; no converted flag |
| DOCX and TIFF upload | Hidden until verified |
| Existing failing tests | 19 in schema editor/S-004R checks plus one DocumentWorkspacePage test; pre-existing |
| New dialog component tests | NOT RUN (none written) |
