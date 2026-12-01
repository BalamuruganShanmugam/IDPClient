# CLIENTPKG-009 Extraction Viewer

## Enterprise Work Package

### Status

Draft Baseline

### Objective

Implement an enterprise-grade extraction viewer that displays extracted document fields, confidence values, extraction metadata, and lifecycle information for a document after classification and before review and validation.

The module must be fully API-driven, read-only, and ready for WP-010 Review & Validation integration.

### Scope

#### Included
- Document extraction viewer at /documents/{documentId}/extraction
- Route integration from status and classification flows
- Lifecycle summary using document status, current stage, and progress returned by the server
- Extraction summary and confidence categorization
- Extracted field grid with sorting, filtering, paging, search, and export-ready configuration
- Field details panel for selected field inspection
- Confidence visualization for extraction and per-field values
- React Query data access with typed DTO mapping
- Audit trace readiness for every extraction request
- Loading, empty, unauthorized, timeout, and network error states
- Accessibility and responsive behavior for desktop, tablet, and mobile
- Unit, component, route, and API contract tests

#### Excluded
- Field editing in WP-009
- Manual correction or validation editing
- Review approval decisions
- OCR engine implementation
- Extraction engine orchestration
- Mock-data-backed extraction results

### Business Requirements

#### User Story 1
As a business user, I want to view extracted document data so that I can validate information before approval.

#### User Story 2
As a reviewer, I want to view extraction confidence so that I can identify low-confidence fields.

#### User Story 3
As an administrator, I want extraction metadata available so that audit and troubleshooting are possible.

### Functional Requirements

1. The page shall load extraction data from GET /api/v1/documents/{documentId}/extraction.
2. The page shall display the document summary, extraction metrics, extracted fields, and field metadata.
3. The page shall display lifecycle values returned by the server, including DocumentStatus, CurrentStage, and Progress.
4. The page shall be read-only.
5. The page shall support field search, sorting, filtering, and paging through the grid component.
6. The page shall present confidence using color-coded rules:
   - High: 90% and above
   - Medium: 75% to 89%
   - Low: below 75%
7. The page shall support keyboard navigation and screen reader labeling.
8. The page shall render properly across desktop, tablet, and mobile breakpoints.

### Client Contract

#### Route
/documents/{documentId}/extraction

#### Navigation
- Status → Extraction
- Classification → Extraction
- Extraction → Status
- Extraction → Repository

#### Lifecycle Integration
The extraction viewer shall display the lifecycle fields returned by the server without recomputing stage state locally.

### API Contract

#### Read
GET /api/v1/documents/{documentId}/extraction

#### Response DTO
- DocumentId
- DocumentName
- DocumentType
- DocumentStatus
- CurrentStage
- Progress
- OverallConfidence
- ExtractedAt
- ExtractionEngine
- ExtractionVersion
- Fields

#### Field DTO
- FieldName
- FieldValue
- Confidence
- PageNumber
- Source
- ValidationStatus
- BoundingBoxReference

#### Response Shape Example
```json
{
  "documentId": "DOC001",
  "documentName": "InsuranceClaim.pdf",
  "documentType": "InsuranceClaim",
  "documentStatus": "Processing",
  "currentStage": "ExtractionCompleted",
  "progress": 85,
  "overallConfidence": 96.2,
  "extractedAt": "2026-10-15T10:00:00Z",
  "extractionEngine": "Bold-IDP",
  "extractionVersion": "1.0",
  "fields": [
    {
      "fieldName": "Claim Number",
      "fieldValue": "CLM-1001",
      "confidence": 99.5,
      "pageNumber": 1,
      "source": "OCR",
      "validationStatus": "Pending",
      "boundingBoxReference": "page-1-box-7"
    }
  ]
}
```

### Security Model

- Read-only access only in WP-009
- No field edits, overrides, or validation writes
- Document access must respect tenant isolation and authorization rules enforced by the server
- The client must not assume access to a document that is not explicitly returned by the API

### Validation Rules

- DocumentId is required for route resolution and API calls
- Extraction field confidence must be numeric and within 0-100
- Progress must be numeric and within 0-100
- Dates returned by the API must be parseable ISO timestamps
- Empty field collections shall render an empty-state message instead of a broken grid
- Invalid or missing payloads shall surface an error state

### Audit Requirements

Every extraction request must record:
- DocumentId
- UserId
- Timestamp
- CorrelationId

The audit trail shall support future compliance and retention policies.

### Acceptance Criteria

- Status navigation to extraction works
- Extraction page loads successfully
- Extraction page displays extracted fields
- Extraction page displays confidence values
- Extraction page displays lifecycle information
- Extraction page supports filtering and search
- Extraction page is responsive
- Extraction page is accessible
- API returns the DocumentExtractionDto contract
- API response includes lifecycle fields
- No mock data is used in the extraction viewer
- Audit information is available through the request path and server logging
- Specifications and architecture documents are updated

### Follow-On Readiness

The module shall reserve its field details panel, data model, and page structure so that editing, correction, and approval actions, delivered by the follow-on editing package, can be introduced without redesigning the viewer.