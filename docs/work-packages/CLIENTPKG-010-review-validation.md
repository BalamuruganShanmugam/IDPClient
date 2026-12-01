# CLIENTPKG-010 Review & Validation

## Enterprise Work Package

### Status

Draft Baseline

### Objective

> Editing, correction, draft save, approve and reject-with-reason are not part of this package. They are owned by the follow-on editing work: S-004R Enterprise Review Experience (`openspec/specs/review-experience/S-004R/spec.md`), which has its own write API contract. This package defines the canonical user-facing route `/documents/{documentId}/review` and the three-region layout; S-004R must render its review mode on that route and adopt this layout and the 90/75 confidence bands. The route and layout reconciliation is decision D-026 in `.agent/DECISIONS-REQUIRED.md`.

Implement the enterprise read-only review workspace that becomes the primary review experience.

The workspace must be route-driven, accessible, audit-aware, and laid out per `architecture/review-workspace-layout.md`: a queue region (20%), a Syncfusion PDF viewer (50–55%) and an extracted-data panel (25–30%) with field cards, issue count and a Next Issue button.

### Scope

#### Included
- Review workspace at /documents/{documentId}/review
- Review workspace handoff from the document repository and document flows
- Syncfusion PDF viewer integration for the original document
- Document metadata, lifecycle status, classification summary, extraction summary, and confidence indicators
- Review queue region fed by the Needs Review slice of GET /api/v1/documents, and extracted-field cards with issue count and Next Issue navigation
- Read-only confidence, status, and permission visualization
- React Query-backed data loading with typed DTO mapping
- Loading, unauthorized, not found, and network error states
- Accessibility, keyboard navigation, and responsive behavior
- Component, route, and API contract tests

#### Excluded
- Server-side workflow persistence implementation
- Policy authoring or rule administration
- OCR, classification, or extraction engine orchestration
- Edit, approve, reject, and draft-save actions
- Document editing and annotation authoring
- Mock-data-only review logic without route support

### Business Requirements

#### User Story 1
As a reviewer, I want to inspect document context so that I can understand the current processing state.

#### User Story 2
As a reviewer, I want to see extraction results so that I can assess the quality of the data.

#### User Story 3
As an operator, I want to see permission context so that I understand what actions are available in later phases.

### Functional Requirements

1. The page shall load the review workspace from GET /api/v1/documents/{documentId}/review-workspace.
2. The page shall display the original document in a Syncfusion PDF viewer.
3. The page shall display extracted fields, document context, lifecycle status, classification summary, extraction summary, and permission context.
4. The page shall render the extracted fields as read-only field cards in the extracted-data panel, with an issue count and Next Issue navigation.
5. The page shall visualize confidence and status without edit controls.
6. The page shall expose a dedicated route at /documents/{documentId}/review.
7. The page shall support review navigation from the repository and document flows.

### Client Contract

#### Route
/documents/{documentId}/review

#### Workflow Actions
- None in this phase

#### Review Surface
- PDF viewer for the original document
- Header metadata summary
- Lifecycle summary
- Classification summary
- Extraction summary
- Read-only field cards (extracted-data panel) with issue count and Next Issue
- Review queue region
- Permission summary

### API Contract

#### Read
GET /api/v1/documents/{documentId}/review-workspace

For non-PDF originals the server supplies a PDF rendition as previewUrl.

#### Expected Review DTO Fields
- documentId
- documentName
- documentType
- document
- lifecycle
- classificationSummary
- extractionSummary
- extractionFields
- viewerContext
- reviewContext
- permissions

#### Expected Field DTO Fields
- fieldName
- fieldValue
- confidence
- validationStatus
- pageNumber

### Validation Rules

- DocumentId is required for route resolution and API calls
- Classification and extraction confidence values must be visible to the user
- Permission information must be displayed in read-only mode
- Extracted field values must be displayed without edit controls
- Read-only field-card list interactions may support filtering by issue or confidence level and search
- The viewer must support zoom, search, page navigation, fit-to-width, fit-to-page, thumbnails, and toolbar actions

### Security Model

- Review access must respect tenant isolation and authorization rules enforced by the server
- The client must not allow edit or approval actions for inaccessible documents
- No privileged workflow action shall be assumed from route presence alone
- Audit data shall be read-only from the client perspective

### Audit Requirements

Every review workspace request must record:
- DocumentId
- UserId
- Timestamp
- CorrelationId

The audit trail shall support future workflow traceability, operational support, and compliance review.

### Acceptance Criteria

- Review route works
- Review workspace loads document and field data
- PDF viewer renders in read-only mode
- Read-only summary sections work
- Confidence and permission context is visible
- Accessibility passes
- Specifications are updated
- Architecture documents are updated

### WP-011 Continuity

The review workspace must align with the primary document experience so that future edit, audit, and exception-handling features can share the same document context without reworking the workspace layout.