# Document Review Experience

## Purpose

Describe the intended end-user experience for the enterprise review station.

## Experience Goals

- Let reviewers inspect the original PDF and extracted results side by side
- Keep the workspace read-only in the current phase
- Surface the queue, issue count, and extraction fields clearly
- Enable quick navigation between low-confidence fields via the Next Issue button
- Make the layout usable on large screens and smaller devices
- Prioritize PDF review and field validation over technical diagnostics

## Information Hierarchy

1. Document identity and issue count
2. Original document viewer (primary workspace)
3. Queue navigation
4. Extraction field cards with confidence indicators
5. Low-confidence field validation messages
6. Field-level inspection and page navigation

## Read-Only Rules

- No field-value editing controls
- No save, approve, or reject controls in this phase
- No annotation authoring controls
- No mutation of extracted values from the UI
- Issue navigation is read-only (Next Issue button only)

## Responsiveness

- Desktop: three-pane review station
- Tablet: stacked regions with the viewer first
- Mobile: stacked layout without tabs

## Performance Goals

- Preserve responsiveness for large PDFs
- Keep the field grid performant for large extraction sets
- Memoize workspace-level derived values where possible
- Avoid unnecessary viewer remounts

## Future Readiness

The workspace is structured to support later phases that may add:

- Field highlighting
- Selection-linked PDF navigation
- Reviewer comments
- Approve/reject workflow actions
- Audit and exception handling enhancements