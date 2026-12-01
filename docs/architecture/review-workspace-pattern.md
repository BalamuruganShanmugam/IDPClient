# Review Workspace Pattern

> **Superseded for layout:** the authoritative review layout is `review-workspace-layout.md` (queue / viewer / fields). This document remains only as a summary of the read-only pattern.

## Purpose

Define the enterprise review workspace pattern used by the read-only primary document experience.

## Pattern Summary

The review workspace is a two-region enterprise layout:
- primary document context region
- operational information region

The pattern is optimized for reviewers and operators who need lifecycle, classification, extraction, and permissions at a glance.

## Regions

### Document Region
Contains the document header and read-only summary sections:
- document metadata
- lifecycle status
- classification summary
- extraction summary
- extracted field grid

### Information Region
Contains supporting operational context:
- permission summary
- review context notes
- viewer context details

## Component Guidance

Use Syncfusion components for enterprise consistency:
- Grid
- ProgressBar
- Cards
- Badges

## Interaction Guidance

- extracted field rows should support search, sort, and filtering only
- confidence indicators should be visible in summary cards and grid views
- permission context must be visible but not actionable
- the workspace should remain read-only in this phase

## Accessibility Requirements

- keyboard operability for grid and panel controls
- ARIA labels for status and confidence indicators
- visible focus states
- screen reader support for document and review context

## Responsive Behavior

### Desktop
Primary content with a side summary column

### Tablet
Stacked summary panels below the primary content

### Mobile
Single-column document-first layout

## Future Use

This pattern is intended to support later review, correction, approval, and PDF viewer enhancements without reworking the base document workspace.