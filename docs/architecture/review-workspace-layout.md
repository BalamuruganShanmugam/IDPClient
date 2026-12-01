# Review Workspace Layout

## Purpose

Define the review workspace layout for the enterprise document inspection experience.

## Layout Model

The page is organized into three major regions:

1. Queue navigation (20%)
2. Original document viewer (50–55%)
3. Extracted data panel (25–30%)

### Desktop

- Three-column split with full viewport height
- Queue column is a compact fixed-width rail with scrollable item list
- Viewer column uses the largest share of width for the Syncfusion PDF viewer
- Extracted-data column displays extraction fields and issue count
- Issue count and Next Issue button in the header

### Tablet

- Same content stack
- Columns collapse into a vertical flow
- Viewer stays above extracted data to preserve inspection flow

### Mobile

- Single-column stack with queue, viewer, and extracted-data sections
- No tabbed navigation is used in the review station
- Keeps the workspace usable without shrinking the PDF viewer into an unusable surface

## Regions

### Queue

Displays:

- Document name
- Document type
- Confidence
- Review status
- Active document state

### Viewer

Hosts the Syncfusion PDF viewer in read-only mode.

### Extracted Data Panel

Contains:

- Issue count badge in header
- Field cards (name, confidence, value)
- Confidence color indicators (green, orange, red)
- Low-confidence validation messages
- Field selection state for highlighting

## Accessibility

- Landmark regions are labeled
- Queue items are keyboard focusable
- Field cards are keyboard focusable
- Viewer and extracted-data regions maintain predictable focus order

## Future Extension Points

- Field selection state
- Highlight navigation
- Jump-to-field interactions
- Review actions in later phases