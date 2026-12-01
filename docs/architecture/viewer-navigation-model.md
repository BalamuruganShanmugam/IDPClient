# Viewer Navigation Model

## Purpose

Describe how the document viewer participates in the enterprise workflow navigation model.

## Navigation Flow

Status ↓ Classification ↓ Extraction ↓ Viewer ↓ Review (diagnostic views; the repository opens the review workspace only)

## Navigation Rules

1. Every route must preserve the active DocumentId.
2. Workflow context must be carried forward without hardcoding identifiers.
3. Navigation from status views must land on the correct viewer route. Repository rows open the review workspace only.
4. The viewer is the workspace experience for diagnostic document inspection; the entry point into it is not defined here (see open items).
5. Tabs within the workspace must preserve the current document context.

## Route Semantics

### /documents/{documentId}
Primary workspace route for opening the document viewer.

### /documents/{documentId}/viewer
Explicit viewer route for bookmarks, deep links, and future review handoff.

## Context Propagation

The navigation model should preserve:
- document identifier
- lifecycle stage
- document status
- progress state
- extraction selection context when available

## Integration Points

- status page action links
- classification page handoff links
- extraction panel row selection
- review handoff links

## Behavioral Requirements

- routes must remain stable during refresh
- route transitions should not reset document context
- a missing document identifier should surface a guarded error state
- deep links should resolve directly to the viewer workspace when the backend supports them

## Future Extensions

The navigation model should remain compatible with:
- review notes
- audit trails
- validation workflows
- document sharing links
- external workflow approvals