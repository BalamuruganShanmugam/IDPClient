# WP-011 Document Viewer

> **Superseded for implementation.** The client work package `docs/work-packages/CLIENTPKG-011-document-viewer.md` is the current specification for this module and takes precedence over this file wherever they differ (routes, navigation, row actions, confidence bands 90/75, read-only scope). The review-only repository, three-region review layout and follow-on editing decisions are recorded in `docs/architecture/review-workspace-layout.md` and decision D-026. This file is retained for its detailed design material only.

## Product Goal
Provide a unified enterprise document viewer workspace for inspection, extraction review, lifecycle awareness, and audit-ready navigation.

## Scope
- Primary document workspace route
- Explicit viewer route
- PDF viewer integration
- Extraction inspection panel
- Lifecycle and progress context
- Audit context presentation
- Read-only review mode

## Out of Scope
- Editing extracted values
- Approvals and dispositions
- Audit persistence
- OCR orchestration
- Workflow engine changes

## Core Behavior
- The viewer must load server-authored document data.
- The viewer must preserve document context across workflow tabs.
- The viewer must support deep links into the document workspace.
- The viewer must remain responsive and accessible.

## User Outcomes
- Reviewers can inspect the document and extracted fields in one place.
- Processors can understand the current lifecycle stage.
- Compliance staff can trace the document context for audit purposes.

## Dependencies
- Document repository routes
- Extraction contract
- Lifecycle model
- Syncfusion viewer components

## Success Criteria
- Workspace route is stable
- Viewer route is stable
- Data loads from APIs
- Extraction panel works
- Lifecycle context displays correctly
- Accessibility checks pass