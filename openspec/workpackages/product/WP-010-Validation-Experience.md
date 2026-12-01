# Bold IDP

> **Superseded for implementation.** The client work package `docs/work-packages/CLIENTPKG-010-review-validation.md` (read-only) and S-004R (editing, approve, reject) is the current specification for this module and takes precedence over this file wherever they differ (routes, navigation, row actions, confidence bands 90/75, read-only scope). The review-only repository, three-region review layout and follow-on editing decisions are recorded in `docs/architecture/review-workspace-layout.md` and decision D-026. This file is retained for its detailed design material only.
# WP-010 Review & Validation Experience
# Product Module Work Package

Version: 1.0  
Status: Draft Baseline  
Repository: bold-idp  
Phase: Product Flow  
Work Package ID: WP-010  
Module: Validation Experience

---

# 1. Work Package Purpose

This work package defines the review and validation experience for the document lifecycle.

The review screen shall make field quality, completeness, and workflow decisions visible through a clear validation and audit model.

---

# 2. Review and Validation Experience

## Status Values

- Valid
- Warning
- Error
- Missing
- Draft
- Approved
- Rejected

## Color Mapping

- Green
- Yellow
- Red

## Example

- Vendor Name — ✅ 98%
- Invoice Number — ✅ 95%
- Currency — ❌ Missing
- Review status — Draft saved

---

# 3. Functional Scope

## In Scope

- validation result display
- review workspace display
- field-level feedback
- field value editing
- missing value visibility
- warning and error classification
- correction guidance
- draft save, approval, and rejection actions
- audit context

## Out of Scope

- server-side workflow persistence implementation
- policy authoring
- backend rule configuration storage

---

# 4. Module Responsibilities

The validation experience owns:

- validation state presentation
- color-coded feedback
- completeness feedback
- quality messaging
- review decision presentation
- audit trail presentation

The module does not own:

- backend rule execution
- rule configuration storage
- system-level policy changes

---

# 5. Data Contract Expectations

Expected fields:

- field name
- field value
- original field value
- validation status
- validation confidence
- correction hint
- current stage
- audit context

---

# 6. Implementation Notes

- valid, warning, error, and missing states must be visually distinct
- draft, approved, and rejected states must also be visually distinct
- the layout shall support at-a-glance quality review
- the validation experience shall remain aligned with the extraction and review workbenches
- the review route shall use /documents/{documentId}/review

---

# 7. Acceptance Criteria

- validation data is visible for each field
- status color mapping is obvious
- missing values are easy to detect
- the page supports downstream review work
- draft save, approve, and reject actions are available
