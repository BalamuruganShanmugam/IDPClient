# CLIENTPKG-006 Document Repository Redesign

## Enterprise Work Package

### Status

Draft Baseline

### Objective

Redesign the document repository as an enterprise work inbox powered by Syncfusion EJ2 Grid.

The repository shall surface business-facing document status, support fast discovery and filtering, and route users into the review workspace only.

### Scope

#### Included
- Repository inbox at /documents/repository
- Syncfusion EJ2 Grid-based document listing
- Search, refresh, upload, and export actions
- Quick status filters for Processing, Needs Review, Completed, and Failed
- Source column and Source filter (source kind and connector) driven by the document source metadata
- Summary cards and confidence indicators
- Server-driven paging, sorting, and filtering contract
- Row click and double-click navigation to /documents/{documentId}/review
- Responsive desktop, tablet, and mobile layout behavior
- Accessibility and keyboard navigation coverage
- Repository data loading, empty, loading, and error states

#### Excluded
- Row-level actions for Status, Classification, Extraction, Viewer, or Review
- Technical workflow-stage navigation from the repository
- Mock-data-only repository behavior
- Document upload processing implementation
- OCR, classification, extraction, or review business logic

### Business Requirements

#### User Story 1
As an operator, I want to search and filter the repository so that I can find documents quickly.

#### User Story 2
As a reviewer, I want to open a document directly in the review workspace so that I can act on it without extra navigation steps.

#### User Story 3
As a support user, I want to see business status and confidence at a glance so that I can triage work efficiently.

### Functional Requirements

1. The page shall load repository data from GET /api/v1/documents.
2. The page shall support search, paging, filtering, and sorting over the repository dataset.
3. The page shall display summary cards for total documents and business statuses.
4. The page shall display quick filters for Processing, Needs Review, Completed, and Failed.
5. The page shall display business status instead of technical workflow stage labels.
6. The page shall allow row click and row double-click to open /documents/{documentId}/review.
7. The page shall provide upload, refresh, and export actions in the repository toolbar.
8. The page shall not expose row actions for status, classification, extraction, viewer, or review surfaces.
9. The page shall support loading, empty, error, and responsive states.
10. The page shall use accessible keyboard and screen-reader patterns for navigation and data inspection.
11. The page shall show each document's source (for example "SharePoint — Finance SharePoint") in a Source column and shall provide a multi-select Source filter. The Source filter sends `sourceKind` (repeatable) and optionally `sourceConnectorId` to GET /api/v1/documents. A document whose source is `Unknown` (ingested before source tracking) shows "Unknown source". A source whose connector was deleted shows the stored connector name.

### Client Contract

#### Route
/documents/repository

#### Primary Actions
- Upload document
- Refresh repository
- Export view
- Open review workspace

#### Repository Surfaces
- Repository summary cards
- Quick filter row
- Search toolbar
- Syncfusion Grid
- Pagination controls

### API Contract

#### Read
GET /api/v1/documents

GET /api/v1/documents accepts the business status as a filter parameter, `sourceKind` (repeatable) and `sourceConnectorId` (see docs/integrations/Integrations-API-Contract.md sections 2.1 and 8.2), and returns totalCount plus per-business-status counts for the summary cards. The technical-to-business status mapping is applied by the server; the client renders the returned business status.

#### Expected Repository DTO Fields
- documentId
- displayFileName
- documentType
- documentStatus
- currentStage
- progress
- confidence
- source (display string, kept for compatibility)
- sourceKind
- sourceConnectorId
- sourceConnectorName
- sourceExternalId
- sourceExternalVersion
- sourceLocation
- sourceRetrievedAtUtc
- sourceTrust
- receivedAt
- uploadedBy
- tenantId
- updatedAt
- fileSignature

### Security Model

- GET /api/v1/documents returns only documents in the caller's tenant that the caller is authorized to read, enforced by the server
- Export view and download actions require the RBAC Export permission and are audited
- The client must not assume access to a document that is not explicitly returned by the API

### Business Status Mapping

The repository shall present only these business statuses:
- Processing
- Needs Review
- Completed
- Failed

Technical lifecycle values such as Uploaded, Queued, OCR, Extraction Result, Classification Result, Validation Result, Review Workbench, and Workflow / Approval shall be collapsed into the business-facing statuses above.

### Acceptance Criteria

- Repository route works
- Repository data loads from the API
- Syncfusion Grid renders the inbox
- Search and filters work
- Summary cards are visible
- Export is available
- Row click and double-click open review
- No technical workflow action buttons appear in the repository
- Accessibility passes
- Source column renders the source for every ingested document and the Source filter narrows the grid server-side
- Specifications are updated
- Architecture documents are updated
