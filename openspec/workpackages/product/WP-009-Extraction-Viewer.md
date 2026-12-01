# Bold IDP

> **Superseded for implementation.** The client work package `docs/work-packages/CLIENTPKG-009-extraction-viewer.md` is the current specification for this module and takes precedence over this file wherever they differ (routes, navigation, row actions, confidence bands 90/75, read-only scope). The review-only repository, three-region review layout and follow-on editing decisions are recorded in `docs/architecture/review-workspace-layout.md` and decision D-026. This file is retained for its detailed design material only.
# WP-009 Extraction Viewer
# Product Module Work Package

Version: 1.0  
Status: Draft Baseline  
Repository: bold-idp  
Phase: Product Flow  
Work Package ID: WP-009  
Module: Extraction Viewer

---

# 1. Work Package Purpose

This work package defines the enterprise extraction viewer that follows classification and precedes review and validation.

The extraction viewer shall present extracted field values, confidence levels, extraction metadata, and lifecycle information in a read-only layout.

---

# 2. Step 5: Extraction Viewer

## Route

/documents/{documentId}/extraction

## UI Responsibilities

- document summary
- extraction metrics
- extracted field grid
- field details panel
- confidence visualization
- lifecycle context

## UI Components

- AppPage
- CardComponent
- GridComponent
- ProgressBarComponent
- Badge

---

# 3. Functional Scope

## In Scope

- API-driven extraction result presentation
- document metadata and lifecycle status display
- field confidence display and categorization
- search, filtering, sorting, paging, and export-ready grid behavior
- field detail inspection for later review workflows

## Out of Scope

- field editing
- manual validation decisions
- extraction engine implementation
- review and approval actions

---

# 4. Module Responsibilities

The extraction viewer owns:

- extraction result presentation
- confidence visualization
- field inspection support
- lifecycle handoff visibility

The module does not own:

- extraction inference
- validation decisions
- approval processing
- server-side persistence

---

# 5. Data Contract Expectations

Expected fields:

- document id
- document name
- document type
- document status
- current stage
- progress
- overall confidence
- extracted timestamp
- extraction engine
- extraction version
- extracted fields

Each field entry should contain:

- field name
- field value
- confidence
- page number
- source
- validation status
- bounding box reference when available

---

# 6. Implementation Notes

- the page must be read-only in WP-009
- the server is the source of truth for lifecycle and extraction values
- route parameters must remain dynamic and cannot be hardcoded
- the field details panel should be structured for future WP-010 review interactions

---

# 7. Acceptance Criteria

- extraction page loads at /documents/{documentId}/extraction
- document summary is visible
- extracted fields are visible
- confidence values are visible
- lifecycle information is visible
- search and filtering are available
- responsive layout behavior is supported
- accessibility requirements are satisfied
- the layout is ready for WP-010 handoff
