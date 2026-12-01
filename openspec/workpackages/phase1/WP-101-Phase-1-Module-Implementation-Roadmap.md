# Bold IDP
# WP-101 Phase 1 Module Implementation Roadmap
# Module-by-Module Delivery Plan

Version: 1.0  
Status: Draft Baseline  
Repository: bold-idp  
Phase: Phase 1 – Core IDP  
Work Package ID: WP-101  
Module: Phase 1 Client Module Delivery Roadmap

---

# 1. Work Package Purpose

This document defines the implementation sequence for the Phase 1 client application.

The plan is to deliver the UI and the service abstractions module by module, with the first priority being document upload, followed by the processing, repository, review, integration, analytics, and administration experiences.

The client application shall not call the server repository directly from page components. All network interaction must go through the service layer so the UI remains replaceable and testable.

The document lifecycle shall be represented explicitly across the client with the following visible stages:

Upload → Document Registered → Processing Status → OCR / Extraction → Classification Result → Validation Result → Review Workbench → Workflow / Approval.

Each processing screen shall show the current stage for the active document, and the stage state shall flow forward as the repository and review data are refreshed.

---

# 2. Delivery Goal

Create a production-aligned client implementation that can:

- upload documents to the bold-idp-server repository
- fetch document lists and document details
- process and refresh document status data
- update extracted and reviewed details
- submit review and approval actions
- load analytics and operational data
- manage admin settings through supported API contracts

---

# 3. Implementation Principles

- build one module at a time
- define the service contract before wiring the page UI
- keep UI components free of direct fetch calls
- use mock data only until the matching server endpoint is available
- keep the service layer aligned to the server repository contract
- preserve the current reference UI shell and layout patterns
- add tests for success, failure, unauthorized, and empty states

---

# 4. Recommended Module Order

## M1 – Upload Module

### Goal

Allow the user to select or drag a document, validate it, send it to the server, and show upload progress and completion state.

### UI Scope

- Upload page
- drag-and-drop panel
- file picker
- upload queue / progress panel
- upload success and error feedback

### Service Scope

- create upload request
- validate file metadata before submit
- send file and supporting metadata to bold-idp-server
- fetch upload result and status after submit

### Data Actions

- create
- fetch status
- update upload progress
- retry upload on failure

### API Contract Topics

- document upload request
- multipart file transfer or equivalent upload contract
- upload response with document identifier
- upload status contract

### Acceptance Criteria

- user can upload a valid document
- invalid files are rejected before submit
- server response is shown in the UI
- upload state is reflected without page refresh
- upload success refreshes the repository, dashboard review count, and processing queue views automatically
- the upload flow establishes the first visible stage in the lifecycle rail
- the repository and downstream processing screens display the current document stage consistently

---

## M2 – Document Repository Module

### Goal

Show document lists, filters, and document details fetched from the server.

### UI Scope

- repository table
- search and filter bar
- document details panel
- history and version summary

### Service Scope

- fetch repository list
- fetch document detail
- fetch history and version data
- update document metadata when allowed

### Data Actions

- fetch
- update
- refresh list

### API Contract Topics

- document list retrieval
- document detail retrieval
- history retrieval
- metadata update contract

### Acceptance Criteria

- repository loads from server data
- search and filter update the list
- document details open correctly
- updates are persisted through the service layer

---

## M3 – Processing Modules

### Goal

Present OCR, classification, extraction, and processing status data from the server.

### UI Scope

- OCR viewer
- classification viewer
- extraction viewer
- processing status screen

### Service Scope

- fetch OCR results
- fetch classification results
- fetch extracted fields
- fetch processing lifecycle status
- refresh processing state

### Data Actions

- fetch
- refresh
- update review-ready field values where allowed

### API Contract Topics

- OCR result contract
- classification result contract
- extraction result contract
- processing status contract

### Acceptance Criteria

- processing status is visible
- OCR and extraction views show server-backed data
- refresh works without breaking the shell
- the processing module shows where the active document sits in the lifecycle chain
- classification, validation, and review views remain stage-aware and consistent with the active document

---

## M4 – Review Module

### Goal

Enable queue handling, document review, field correction, and approval submission.

### UI Scope

- review queue
- review workbench
- document canvas
- extracted data editor
- approval controls

### Service Scope

- fetch review queue
- fetch review item detail
- update extracted field values
- submit approval or rejection
- save review progress

### Data Actions

- fetch
- update
- submit

### API Contract Topics

- review queue contract
- review item contract
- field update contract
- approval action contract

### Acceptance Criteria

- queue items are loaded from the server
- field changes are saved
- approval actions complete successfully
- failures are visible and recoverable
- the review workbench must show the current stage and the handoff to workflow / approval

---

## M5 – Connect Module

### Goal

Manage connector configuration and integration status.

### UI Scope

- integration cards
- connector configuration forms
- mapping views
- sync status summaries

### Service Scope

- fetch connector configuration
- update connector configuration
- fetch integration status

### Data Actions

- fetch
- update

### API Contract Topics

- connector list contract
- connector detail/update contract
- integration status contract

### Acceptance Criteria

- connectors can be viewed
- supported settings can be updated
- status data comes from the service layer

---

## M6 – Operate Module

### Goal

Show analytics and operational health data.

### UI Scope

- analytics dashboard
- monitor view
- KPI cards
- trends and health summaries

### Service Scope

- fetch analytics summary
- fetch monitor metrics
- fetch exception and trend data

### Data Actions

- fetch
- refresh

### API Contract Topics

- analytics summary contract
- monitor metric contract
- dashboard aggregation contract

### Acceptance Criteria

- metrics are loaded from the server
- dashboard refresh is supported
- error states are safe and readable

---

## M7 – Administration Module

### Goal

Provide tabbed admin surfaces for users, schemas, AI and LLM, roles, subscription, security, IP restrictions, and data retention.

### UI Scope

- administration shell
- tabbed admin screens
- user management tables
- settings panels

### Service Scope

- fetch admin lists
- update admin records
- save settings changes
- refresh security and audit summaries

### Data Actions

- fetch
- update
- save
- delete where permitted

### API Contract Topics

- user administration contract
- tenant administration contract
- role administration contract
- security and audit contract
- settings update contract

### Acceptance Criteria

- tab content is loaded from the service layer
- edit and save actions are wired correctly
- access is limited by role and tenant scope

---

# 5. Service Layer Plan

The client shall use a dedicated service layer for all server interaction.

## Planned Service Files

- src/services/apiClient.ts
- src/services/documents.service.ts
- src/services/upload.service.ts
- src/services/processing.service.ts
- src/services/review.service.ts
- src/services/integrations.service.ts
- src/services/analytics.service.ts
- src/services/admin.service.ts

## Service Rules

- pages and components call services only
- services own request construction and response normalization
- services map server errors into UI-safe messages
- services shall support loading, empty, success, validation, unauthorized, and failure states

---

# 6. Server Repository Integration Plan

The bold-idp-server repository should expose the business APIs required by the client modules.

## Required Contract Groups

- document upload
- document fetch and detail retrieval
- document processing status
- OCR output retrieval
- classification result retrieval
- extraction data retrieval and update
- review queue and review action submission
- integration configuration and status
- analytics and monitoring summaries
- administration data fetch and update

## Client Integration Rule

The client implementation should be built against contract-shaped service functions first, then mapped to the final server endpoints when the bold-idp-server repository confirms the route names.

---

# 7. Suggested Delivery Phases

## Phase A – Service Foundation

- create the shared API client wrapper
- standardize request and response handling
- add error normalization
- add loading and retry patterns

## Phase B – Upload and Repository

- implement upload service
- implement repository list and detail service
- connect upload result to repository refresh

## Phase C – Processing Visibility

- implement OCR, classification, extraction, and processing status services
- wire read-only processing screens

## Phase D – Review and Actions

- implement review queue services
- implement field update and approval submission services
- connect the review workbench to server data

## Phase E – Connect, Operate, and Admin

- implement integration, analytics, monitor, and admin services
- connect all remaining shell destinations

---

# 8. Acceptance Criteria

- upload is implemented first and connected to the server contract
- every screen uses the service layer instead of direct fetch calls
- fetch, create, update, and submit operations are separated by module
- server-backed behavior replaces mock data module by module
- the reference UI shell remains unchanged while modules are added

---

# 9. Next Action

The recommended next implementation step is M1 – Upload Module.

