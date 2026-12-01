# CLIENTPKG-011 Document Viewer

## Enterprise Work Package

### Status

Draft Baseline

### Objective

Implement the enterprise document viewer workspace that serves as the base document shell for the application.

The workspace must be API-driven, lifecycle-aware, responsive, accessible, and compatible with the read-only review workspace now using the same PDF viewer patterns.

### Scope

#### Included
- Document viewer workspace at /documents/{documentId}
- Dedicated viewer route at /documents/{documentId}/viewer
- Unified tabs for Plain Text, Overview, Status, Classification, Extraction, Viewer, Review, and Audit
- Syncfusion-based viewer shell and supporting controls
- Lifecycle summary and document header rendering
- Extraction panel integration with highlight navigation metadata
- Audit-ready document context presentation
- Read-only PDF viewer configuration shared with the review workspace
- React Query-backed data loading with typed DTOs
- Loading, error, unauthorized, malformed PDF, and not found states
- Accessibility, keyboard navigation, and responsive behavior
- Component, route, and API contract tests
- Read-only behavior in the base viewer shell

#### Excluded
- Editing of extracted data
- Review decision persistence
- Audit persistence implementation
- OCR and extraction engine orchestration
- Mock-data-backed viewer content
- Primary review workspace responsibilities
- Annotation authoring in the viewer shell

### Business Requirements

#### User Story 1
As a reviewer, I want a unified document workspace so that I can inspect the document and its extracted information in one place.

#### User Story 2
As a processor, I want lifecycle information visible in the viewer so that I can understand the current document stage.

#### User Story 3
As an administrator, I want audit context available in the viewer so that operational and compliance review is possible.

#### User Story 4
As a reviewer, I want the primary read-only review workspace to remain separate from the viewer shell so that document inspection and document review stay loosely coupled.

### Functional Requirements

1. The page shall load the document workspace from the document workspace API.
2. The page shall load extraction data from the extraction API.
3. The page shall expose a dedicated route at /documents/{documentId}/viewer.
4. The page shall expose the workspace route at /documents/{documentId}.
5. The page shall display document header metadata, including page count, upload date and document source (source kind and connector name, with the external location when the server returns it).
6. The page shall display a PDF viewer panel with viewer controls.
7. The page shall display an extraction information panel and support highlight navigation metadata.
8. The page shall display lifecycle status information from the server.
9. The page shall remain read-only in WP-011.
10. The page shall preserve document and lifecycle navigation context across routes.

### Client Contract

#### Routes
- /documents/{documentId}
- /documents/{documentId}/viewer

#### Navigation Flow
Status ↓ Classification ↓ Extraction ↓ Viewer ↓ Review (diagnostic views; the repository opens the review workspace only)

#### Workspace Tabs
- Plain Text
- Overview
- Status
- Classification
- Extraction
- Viewer
- Review
- Audit

#### Lifecycle Display
The workspace shall render the following values from the server:
- Document Status
- Current Stage
- Progress

### API Contract

#### Workspace Read
GET /api/v1/documents/{documentId}/workspace

#### Extraction Read
GET /api/v1/documents/{documentId}/extraction

#### Expected Workspace DTO Fields
- documentId
- documentName
- documentType
- documentStatus
- currentStage
- progress
- uploadedAt
- pageCount
- sourceKind
- sourceConnectorId
- sourceConnectorName
- sourceExternalId
- sourceExternalVersion
- sourceLocation
- sourceRetrievedAtUtc
- sourceTrust
- documentUrl or previewUrl when available (previewUrl is a PDF rendition for non-PDF originals)
- tenantId

#### Expected Extraction DTO Fields
- documentId
- documentName
- documentType
- documentStatus
- currentStage
- progress
- overallConfidence
- extractedAt
- extractionEngine
- extractionVersion
- fields

#### Field DTO Requirements
- fieldName
- fieldValue
- confidence
- validationStatus
- pageNumber
- boundingBoxReference

### Security Model

- Read-only access in WP-011
- Tenant-isolated document access
- Server-enforced authorization for workspace and extraction payloads
- Document source URLs (documentUrl, previewUrl) are served through the platform API with the same tenant and authorization checks, or are short-lived URLs scoped to the requesting user and document
- The PDF viewer service endpoint must be platform-hosted inside the tenant-isolated boundary
- No client-side assumption of access based on route presence
- No edit or approval actions in the viewer workspace

### Validation Rules

- DocumentId is required for route resolution and API calls
- Page count must be a non-negative integer
- Uploaded dates must be parseable timestamps
- Bounding box references must be treated as opaque highlight pointers
- Missing PDFs shall surface a malformed or unavailable viewer state
- Missing document records shall surface a not found state

### Audit Requirements

Every workspace request must record:
- DocumentId
- UserId
- Timestamp
- CorrelationId

The audit trail shall support future compliance reporting and request tracing.

### Acceptance Criteria

- Workspace route works
- Viewer route works
- Syncfusion viewer is integrated
- Document metadata loads
- Extraction panel is visible
- Highlight navigation model is supported
- Lifecycle information is displayed
- Responsive behavior works
- Accessibility passes
- Specifications are updated
- Architecture documents are updated

### Follow-On Readiness

The workspace must leave clean extension points for future review, audit, and workflow enhancements without changing the route contract.