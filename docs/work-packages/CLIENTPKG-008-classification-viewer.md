# CLIENTPKG-008 Classification Viewer

## Enterprise Work Package

### Objective

Provide the first business-visible classification outcome in the document lifecycle by showing the detected document type, confidence score, candidate classes, and manual override entry point for classified documents.

### Scope

#### Included
- Document classification viewer at `/documents/{documentId}/classification`
- Status-module navigation into the classification viewer
- Lifecycle summary using WP-007 document status, current stage, and progress
- Classification model, version, timestamp, confidence, and candidate classes
- Manual override UI and future override service contract
- React Query integration and reusable API service layer
- Unit and integration tests
- Documentation updates

#### Excluded
- Extraction business logic
- Review business logic
- Validation business logic
- Approval workflow implementation
- Any mock-data-backed classification result generation

### Dependencies
- WP-007 Processing Status Foundation
- Document Lifecycle Model
- Repository (back-navigation target only)
- API integration standards
- Classification lifecycle architecture references

### Client contract

#### Route
`/documents/{documentId}/classification`

#### Navigation
- Status → Classification
- Classification Viewer → Status
- Classification Viewer → Repository

#### Lifecycle integration
The classification viewer must display:
- `DocumentStatus`
- `CurrentStage`
- `Progress`

The lifecycle values are sourced from the WP-007 lifecycle API.

### API contract

#### Read
`GET /api/v1/documents/{documentId}/classification`

#### Future override support
The client must keep a reserved override pathway for later enablement.

### DocumentClassificationDto
```ts
export interface DocumentClassificationDto {
  documentId: string;
  documentName: string;
  documentType: string;
  confidence: number;
  classificationModel: string;
  classificationVersion: string;
  classificationStatus: string;
  classifiedAt: string;
  allowOverride: boolean;
  candidateClasses: string[];
}
```

### Acceptance criteria
- Classification endpoint is available
- Classification viewer loads from real API data
- Document summary renders
- Classification result renders
- Confidence renders
- Candidate classes render
- Manual override section renders
- Lifecycle information renders
- Navigation from status works
- Responsive design is supported
- Accessibility is supported

### Notes
- Use Syncfusion EJ2 controls for interactive elements.
- Keep the implementation aligned to enterprise workflow conventions used in WP-006 and WP-007.
