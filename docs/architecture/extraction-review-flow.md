# Extraction Review Flow

## Purpose

Describe the lifecycle transition around WP-009 and the handoff into the read-only review workspace (WP-010) and the follow-on editing package.

## Workflow

Upload
↓
Status
↓
Classification
↓
Extraction Viewer
↓
Review & Validation
↓
Completed

## Stage Intent

### Status
Shows lifecycle progress and exposes the route to the extraction viewer.

### Classification
Provides the predicted document type before extraction review.

### Extraction Viewer
Displays extracted fields, metadata, confidence, and lifecycle state in read-only mode.

### Review & Validation
Read-only in WP-010. Field editing, correction, validation, and approval controls are delivered by the follow-on editing package.

## Route Integration

The extraction viewer route must accept the document identifier dynamically:
- /documents/{documentId}/extraction

The route must not rely on hardcoded identifiers or local mock data.

## Entry Points

- Status action link
- Classification handoff link

## Exit Points

- Back to status
- Forward to review and validation when the review workspace is enabled

## Transition Rules

- Extraction may only be viewed once the server returns a document identifier and extraction payload.
- The viewer must remain read-only.
- Missing extraction data shall be handled as an empty state or error state depending on the API response.
- Review and validation actions are reserved for the follow-on editing package.

## Audit and Compliance

Every extraction request should emit an auditable event with:
- document identifier
- user identifier
- timestamp
- correlation identifier

This supports traceability for operational support and future compliance review.