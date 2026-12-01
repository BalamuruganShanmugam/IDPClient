# S-002R Enterprise Document Repository (Document Investigation Workspace)

Supersedes the previous S-002R repository module document.

> **Scope note:** The repository list and navigation are governed by CLIENTPKG-006 (work inbox: statuses Processing / Needs Review / Completed / Failed; a row opens the review workspace only). This document describes a read-only diagnostic details view; it is not reachable from repository rows, and its Ready / Approved statuses and Download, Export, Retry actions apply only where the server returns matching permissions and lifecycle mapping.

Repository is a **read-only investigation workspace**. Approve, reject, assign, save draft and field edits belong to Review only.

## List page
The repository list is defined by CLIENTPKG-006 and `repository-status-mapping.md`; it is not specified here.

## Details page (`/documents/:documentId`)
- Header "DOCUMENT DETAILS", status badge, "Document Investigation – Read Only".
- Metadata section above the viewer; 75/25 viewer/extraction layout.
- Actions (shown only when server-returned permissions allow; Download, Export Data and history export require the RBAC Export permission and are audited): Download, Export Data, View History; Open Review (Review Required), View Review Record (Approved), Retry Processing (Failed).
- Extraction panel: total fields, average confidence, low-confidence count, requires review; field search (name, value, source).
- History: Syncfusion right sidebar timeline with JSON/CSV export.
- Empty states: grid, missing extraction, load failure.

## Server contract (client expectations; server work tracked separately)
- `GET /api/v1/documents/{id}` metadata DTO (DocumentName, Status, DocumentType, SchemaName, Confidence, PageCount, UploadedBy, CreatedAt, UpdatedAt, ExtractionVersion).
- Extraction summary DTO (TotalFields, AverageConfidence, LowConfidenceFields, RequiresReview).
- `GET /api/v1/documents/{id}/history` (client falls back to a derived timeline if absent).
- `POST /api/reviews/{documentId}/open` if missing; the client currently navigates to the review route.
