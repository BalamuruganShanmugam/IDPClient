# Bold IDP
# WP-102 Upload Module
# Phase 1 Document Intake Implementation Work Package

Version: 1.0  
Status: Draft Baseline  
Repository: bold-idp  
Phase: Phase 1 – Core IDP  
Work Package ID: WP-102  
Module: Document Ingestion (M101)

---

# 1. Work Package Purpose

This work package defines the first production-oriented Phase 1 client module implementation.

The Upload Module is the first module to connect the reference UI shell to the bold-idp-server repository through a real service abstraction.

The module shall allow the user to select or drag a document, validate the file, submit the upload request, observe upload progress or completion, and refresh the document repository after a successful upload.

The upload flow shall also enforce uniqueness for the current tenant so the same document is not submitted more than once from the client application.

The upload action is the first visible stage in the lifecycle rail and must transition the document into the registered state before processing continues.

---

# 2. Business Outcome

The upload experience must provide the earliest end-to-end document intake path for the Bold IDP platform.

The client shall support:

- file selection
- drag-and-drop intake
- client-side validation
- server-backed upload submission
- upload progress and status feedback
- upload uniqueness validation and duplicate prevention
- repository refresh after upload
- safe error handling and retry
- current-stage display for the newly uploaded document

---

# 3. Scope Boundaries

## In Scope

- upload page implementation
- upload dialog or panel behavior
- upload service abstraction
- upload state management
- document repository refresh after upload
- validation feedback
- error and unauthorized states
- upload-related tests

## Out of Scope

- actual file storage implementation in the server repository
- OCR processing implementation
- classification processing implementation
- extraction processing implementation
- backend virus scanning implementation unless exposed by the server contract
- non-upload document workflows

---

# 4. Reference UI Alignment

The upload surface must preserve the approved reference UI shell.

The upload content area should follow the same visual language used in the existing reference dashboard and workbench surfaces:

- card-based layout
- clear action hierarchy
- prominent drop zone
- visible progress state
- simple success and failure feedback
- no direct fetch logic in page components

---

# 5. Module Responsibility

## Owns

- upload UI
- upload validation UX
- upload service wrapper
- upload queue and progress display
- upload success handling
- repository refresh trigger after upload
- duplicate upload prevention

## Does Not Own

- server file persistence
- document processing pipeline
- OCR execution
- extraction execution
- long-term repository storage policy

---

# 6. API Contract Breakdown

This module should be implemented against a service contract layer that can later be mapped to the final bold-idp-server endpoints.

## 6.1 Upload Submission Contract

### Purpose

Submit a document file and metadata to the server.

### Input Fields

- file
- original file name
- file size
- MIME type
- tenant context
- source channel
- optional document type hint
- optional notes or tags

### Output Fields

- upload id
- document id
- server status
- display message
- created timestamp
- next refresh target

### Required Behavior

- reject unsupported file types before submit
- reject oversize files before submit when the client rule is available
- preserve metadata needed by the server
- the upload action must always call the upload service and the service must issue a multipart HTTP request to /api/documents/upload before any local fallback is used
- reject duplicate uploads for the same tenant and file signature before submission
- show a user-safe message when the selected file has already been uploaded
- return a stable identifier for follow-up fetch operations
- set the lifecycle stage to Document Registered after a successful upload response is received

---

## 6.2 Upload Progress Contract

### Purpose

Expose live or simulated upload progress to the UI.

### Output Fields

- upload id
- progress percent
- bytes sent
- total bytes
- current phase
- status label
- retryable flag

### Required Behavior

- progress must update without page reload
- failure state must be visible
- retry state must be explicit

---

## 6.3 Upload Result Contract

### Purpose

Confirm the upload outcome after submission.

### Output Fields

- document id
- upload id
- processing state
- repository status
- created at
- updated at
- message

### Required Behavior

- success must be reflected in the repository
- the document record must be available for downstream screens
- upload result must support follow-up navigation
- the upload result must become the input for Processing Status, OCR / Extraction, Classification Result, Validation Result, Review Workbench, and Workflow / Approval screens

---

## 6.4 Repository Refresh Contract

### Purpose

Refresh the repository after upload so the new document appears immediately.

### Input Fields

- tenant id
- pagination state
- filter state
- sort state

### Output Fields

- refreshed document list
- new document record
- total count
- last updated timestamp
- refreshed downstream summaries
- refreshed review queue counts
- refreshed dashboard KPI counts

### Required Behavior

- refresh should be triggered automatically after success
- refresh should be safe after retry or partial failure
- dashboard repository, review queue, and related summary views shall reflect the new upload without a manual page reload
- refreshed views must carry the current document stage so the stage rail remains synchronized

---

## 6.5 Error Contract

### Purpose

Normalize server or network failures into UI-safe messages.

### Output Fields

- error code
- error message
- retryable flag
- validation field errors
- trace or correlation id if exposed safely

### Required Behavior

- unauthorized responses must route to the approved auth flow
- validation errors must render inline where possible
- unexpected failures must be shown in a generic safe message

---

# 7. File-by-File Implementation Steps

The upload work should be implemented in the following file sequence.

## 7.1 Service Foundation

### Create

- src/services/apiClient.ts

### Responsibilities

- centralize server communication
- provide request helpers for JSON and multipart form data
- normalize response errors
- add a consistent timeout and failure path

### Notes

- do not place fetch calls directly in pages
- preserve compatibility with future server endpoints
- use the shared API base URL convention from openspec/architecture/Api-Integration-Map.md

---

## 7.2 Upload Service

### Create

- src/services/upload.service.ts

### Responsibilities

- submit upload requests
- expose upload progress or simulated progress hooks if required
- map server upload response into client state
- expose retry helpers
- enforce client-side unique upload validation before transport

### Route Map

- Base URL: VITE_BOLD_IDP_API_BASE_URL or VITE_BOLD_IDP_SERVER_URL, with local development default https://localhost:56432/
- API prefix: /api/v1
- Upload endpoint: POST /api/v1/documents/upload
- Repository refresh endpoint: GET /api/v1/documents

### Suggested Service Functions

- uploadDocument
- getUploadStatus
- retryUpload
- cancelUpload if later required by the server contract

---

## 7.3 Repository Service Extension

### Update

- src/services/document.service.ts

### Responsibilities

- fetch repository list after upload
- fetch document detail by id
- expose refresh helpers for newly uploaded documents
- keep repository list and upload result aligned

### Suggested Service Functions

- getDashboardDocuments
- getDocuments
- getDocumentById
- refreshDocuments

---

## 7.4 Upload State

### Create

- src/store/uploadSlice.ts

### Responsibilities

- track selected file
- track upload status
- track progress
- track errors
- track upload completion

### Suggested State Fields

- selectedFile
- uploadStatus
- progressPercent
- uploadId
- documentId
- errorMessage
- retryable

---

## 7.5 Store Registration

### Update

- src/store/index.ts if store composition is centralized there
- src/store/hooks.ts if typed hooks need adjustment
- any root store file that registers reducers

### Responsibilities

- register upload state reducer
- keep auth, tenant, notification, settings, and upload state aligned

---

## 7.6 Route Registration

### Update

- src/app/routing/RouteConstants.ts
- src/app/routing/routes.tsx

### Responsibilities

- keep the upload route stable
- connect the upload screen to the shell navigation
- ensure protected routing remains active

---

## 7.7 Upload Page

### Update

- src/modules/upload/pages/UploadPage.tsx

### Responsibilities

- replace static UI with service-backed behavior
- support drag and drop
- support file picker selection
- dispatch upload action
- show progress and completion state
- show safe error messages

### Page Behavior

- when a file is chosen, validate it locally
- when upload starts, show loading or progress
- when upload starts, the page must invoke the upload service immediately so the network request is triggered
- when upload succeeds, refresh repository data and show confirmation
- when upload fails, show retry and explanation

---

## 7.8 Upload UI Components

### Create

- src/modules/upload/components/UploadDropzone.tsx
- src/modules/upload/components/UploadProgressPanel.tsx
- src/modules/upload/components/UploadResultPanel.tsx
- src/modules/upload/components/UploadValidationSummary.tsx

### Responsibilities

- isolate visual concerns from the page
- keep the page thin and testable
- support future reuse in batch upload flows

---

## 7.9 Tests

### Create or Update

- src/services/upload.service.test.ts
- src/modules/upload/pages/UploadPage.test.tsx
- src/store/uploadSlice.test.ts

### Test Coverage

- valid file upload path
- invalid file rejection
- upload failure and retry path
- unauthorized response handling
- progress state display
- repository refresh after success

---

# 8. Implementation Sequence

The recommended execution order is:

1. create the shared API client wrapper
2. implement the upload service
3. extend the repository service
4. add upload state management
5. wire the upload route and page
6. extract reusable upload UI components
7. add tests
8. verify repository refresh after successful upload

---

# 9. Expected API Contract Areas in bold-idp-server

The client should be prepared to integrate with the following server contract areas once the server repository is ready:

- document upload submission
- upload status lookup
- document list retrieval
- document detail retrieval
- processing state lookup after upload
- validation or rejection response mapping

The final endpoint names can remain server-owned, but the client service interface should stay stable.

---

# 10. Acceptance Criteria

- the upload flow is implemented with a service layer and no direct fetch calls in the page
- the upload action triggers a multipart API request to the upload endpoint before any fallback path is used
- valid uploads are accepted and invalid files are rejected safely
- upload completion is visible to the user
- the repository refreshes after upload success
- upload errors are understandable and retryable where possible
- tests cover success, failure, and validation behavior

---

# 11. Open Questions

- Will bold-idp-server expose multipart upload directly, or will it require a staged upload token flow?
- Should upload progress be based on actual network progress events or server-side polling?
- Should batch upload be included in the first upload iteration or deferred to a later work package?

---

# 12. Next Delivery Step

After this work package, the recommended next module is Document Repository.
