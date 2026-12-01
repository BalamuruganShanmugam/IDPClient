# Bold IDP

> **Superseded for implementation.** The client work package `docs/work-packages/CLIENTPKG-008-classification-viewer.md` is the current specification for this module and takes precedence over this file wherever they differ (routes, navigation, row actions, confidence bands 90/75, read-only scope). The review-only repository, three-region review layout and follow-on editing decisions are recorded in `docs/architecture/review-workspace-layout.md` and decision D-026. This file is retained for its detailed design material only.
# WP-008 Classification Viewer
# Product Module Work Package

Version: 1.0  
Status: Draft Baseline  
Repository: bold-idp  
Phase: Product Flow  
Work Package ID: WP-008  
Module: Classification Viewer

---

# 1. Work Package Purpose

This work package defines the classification review screen for document type prediction.

The classification screen shall show the predicted type and the confidence of the model result.

---

# 2. Step 4: Classification Viewer

## Route

/processing/classification/{id}

## Display Types

- Invoice
- Purchase Order
- Receipt
- Contract

## Mock Response

```json
{
  "documentType": "Invoice",
  "confidence": 96
}
```

## UI Components

- AppCard
- Badge
- GridComponent

---

# 3. Functional Scope

## In Scope

- classification result display
- confidence badge rendering
- alternate type visualization
- document-context display
- lifecycle stage awareness

## Out of Scope

- model training
- classification engine implementation
- server scoring pipeline
- rule authoring

---

# 4. Module Responsibilities

The classification viewer owns:

- classification result presentation
- predicted type display
- confidence visualization
- simple decision support for the reviewer

The module does not own:

- prediction generation
- training data management
- server inference orchestration

---

# 5. Data Contract Expectations

Expected fields:

- document id
- document type
- confidence
- current stage
- alternate type suggestions if available

---

# 6. Implementation Notes

- the page shall be read-only for the initial product flow
- the document type should be visible as a clear badge or result label
- the mock response shall match the server contract shape

---

# 7. Acceptance Criteria

- classification page loads at /processing/classification/{id}
- predicted document type is visible
- confidence value is visible
- layout uses approved UI components
- page remains stage-aware within the lifecycle flow
