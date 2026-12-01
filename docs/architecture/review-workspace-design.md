# Review Workspace Design

## Purpose

Define the review workspace used as the primary document inspection station.

## Workspace Goals

- provide a document-specific review route
- surface the queue, original document, and extracted-field context in one view
- keep document context readable at decision time
- preserve deep-link navigation for direct document access
- remain ready for later workflow expansion without changing the route contract

## Layout

The workspace uses a three-pane pattern:
- left queue region for document navigation (20% width)
- center document viewer region for the uploaded PDF (50–55% width)
- right extracted-data region for field inspection (25–30% width)

The layout spans the full viewport height with no stacked card layouts.

## Component Guidance

Use the approved Syncfusion and shared wrappers for enterprise consistency:
- Syncfusion PDF Viewer as the primary document surface (not placeholder panels)
- Compact queue items with document name, type, and confidence
- Field cards in the extracted-data panel
- Badges for confidence indicators with color-coded tones (High >= 90%, Medium 75–89%, Low below 75%; see field-confidence-strategy.md)
- Issue count and issue navigation controls in the header

## Interaction Rules

- the document viewer must always remain visible when the source document URL is available
- extracted fields may be inspected and selected, which navigates the PDF to the field's page
- queue navigation must keep the current document highlighted
- any missing extraction payload should show an empty state instead of blocking the viewer
- issue navigation (Next Issue button) moves focus to the next low-confidence or invalid field
- field selection navigates the PDF viewer to the field's page (source-area highlighting is a future extension and needs page coordinates in the field DTO)
- the review page is read-only; no field edits are permitted in this phase

## Responsive Behavior

### Desktop
Three-pane review station with queue, viewer, and extracted-data panels

### Tablet
Panels stack vertically, with the viewer kept above extracted data

### Mobile
Single-column scrollable layout with queue, viewer, and extracted-data sections

## Accessibility Requirements

- keyboard access for queue selection and field cards
- screen reader labels for status, confidence, and issue indicators
- visible focus states throughout the workspace
- meaningful error messaging for load and authorization failures

## Extension Points

The layout must remain compatible with future review actions, extraction highlighting, approve/reject, and audit enhancements.