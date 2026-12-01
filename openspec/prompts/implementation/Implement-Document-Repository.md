Frontend Implementer Agent

Implement:

WP-006 Document Repository

Repository:
bold-idp

Use:

- docs/work-packages/CLIENTPKG-006-document-repository.md
- Frontend Architecture Principles
- UI Standards
- Design Tokens
- Syncfusion Theme Standards
- Syncfusion Component Standards
- Navigation Specification
- Workbench Guidelines

Generate:

Pages

- DocumentRepositoryPage

Components

- DocumentGrid
- RepositoryToolbar
- DocumentFilters
- StatusBadge
- DocumentActions

Redux

- documentRepositorySlice
- selectors
- thunks

Services

- documentRepository.service.ts

Routes

- /documents/repository

Tests

- unit tests
- component tests
- accessibility tests

Requirements

Use:

- AppGrid
- AppToolbar
- AppDialog

Syncfusion:

- GridComponent
- ToolbarComponent
- TextBoxComponent
- DialogComponent
- ToastComponent

Implement:

Search

Filtering

Status Visualization

Lifecycle Actions

Repository Metrics

Responsive Design

Localization

Accessibility

Do not implement:

OCR logic

Extraction logic

Workflow logic

Database logic