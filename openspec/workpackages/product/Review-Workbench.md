# Bold IDP

> **Legacy draft; not WP-011.** The ID WP-011 belongs to the Document Viewer (`docs/work-packages/CLIENTPKG-011-document-viewer.md`). The review workspace is specified by `docs/work-packages/CLIENTPKG-010-review-validation.md` (route `/documents/{documentId}/review`, three-region layout, read-only) and by S-004R for editing, approve and reject. Routes and layout in this file are superseded.
# WP-011 Review Workbench
# Product Module Work Package

Version: 1.0  
Status: Draft Baseline  
Repository: bold-idp  
Phase: Product Flow  
Work Package ID: WP-011  
Module: Review Workbench

---

# 1. Work Package Purpose

This work package defines the most important operational screen in the product.

The review workbench is where a user inspects the document, edits extracted fields, resolves validation issues, and decides the final action.

---

# 2. Step 7: Review Workbench

## Route

/review/workbench/{id}

## Layout

- Left: Document Preview
- Center: Editable Extracted Fields
- Right: Validation
- Actions

## Actions

- Approve
- Reject
- Correct
- Reprocess

## Syncfusion Components

- SplitterComponent
- GridComponent
- DialogComponent
- Tabs

---

# 3. Functional Scope

## In Scope

- review canvas
- editable field panel
- validation summary panel
- action buttons
- reprocess and correction support
- current stage display

## Out of Scope

- workflow engine implementation
- approval routing implementation
- server-side task assignment logic

---

# 4. Module Responsibilities

The review workbench owns:

- human-in-the-loop review UX
- field correction interaction
- final review actions
- context-aware stage display

The module does not own:

- workflow orchestration
- server approval rules
- external notifications

---

# 5. Data Contract Expectations

Expected fields:

- document id
- preview source
- editable extracted fields
- validation issues
- review status
- current stage
- action availability

---

# 6. Implementation Notes

- the review workbench is the final decision screen before completion
- all critical field and validation information should be visible without losing context
- the action area shall support approve, reject, correct, and reprocess flows

---

# 7. Acceptance Criteria

- review page loads at /review/workbench/{id}
- preview, editable fields, and validation panels are visible
- action buttons are present
- dialog-driven interactions are supported
- the current stage is visible and synchronized with the active document
