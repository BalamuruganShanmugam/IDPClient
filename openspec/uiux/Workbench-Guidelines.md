# Bold IDP
# Workbench Guidelines
# UI/UX Workbench Specification

Version: 1.0  
Status: Draft Baseline  
Scope: Bold IDP client repository

---

# 1. Purpose

This document defines the approved workbench interaction model for document-centric experiences.

It applies to review, OCR, extraction, and workflow approval surfaces.

---

# 2. Workbench Principles

- document preview must remain visible
- data entry and validation should be easy to compare against the document
- confidence and error signals must be visible
- actions must be reachable without obscuring the document
- keyboard efficiency matters
- the document preview should use the EJ2 PDF Viewer when document highlighting is required

---

# 3. Workbench Regions

## Left

Document Preview

## Center

Data

## Right

Validation / Confidence / Actions

---

# 4. Interaction Rules

- highlight field-to-document relationships clearly
- keep validation states visible
- use splitter-based or pane-based layouts where needed
- maintain action discoverability
- support keyboard navigation across the workbench
- keep each major panel independently usable without forcing synchronized scrolling

---

# 5. Scroll Rules

## Document Preview Independent Scroll

The document preview panel shall scroll independently from the data and validation panels.

## Data Panel Independent Scroll

The data panel shall support its own scroll position for dense field review.

## Validation Panel Independent Scroll

The validation panel shall not force the preview panel to scroll with it.

---

# 6. Confidence Standards

- 95-100 Green
- 80-94 Yellow
- Below 80 Red

Confidence values shall be visually labeled and consistently interpreted across workbench screens.

---

# 7. Review Actions

- Approve
- Reject
- Correct
- Reprocess

Review actions shall be present in a predictable action region and must not obscure the document preview.

---

# 8. Applicable Experiences

- Review Workbench
- OCR Viewer
- Extraction Viewer
- Workflow Approvals
- Document detail review flows

---

# 9. Visual Rules

- document preview should be readable and stable
- data panels should support dense field review
- validation should use clear severity colors and labels
- actions should remain grouped and obvious

---

# 10. Acceptance Criteria

- workbench screens feel aligned across modules
- preview-data-actions pattern is preserved
- reviewers can understand confidence and validation quickly
- PDF preview highlighting is available where extraction reconciliation requires it
