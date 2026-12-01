# Repository Status Mapping

## Purpose

Define how technical document lifecycle values collapse into business-facing repository statuses.

## Business Status Set

- Processing
- Needs Review
- Completed
- Failed

## Mapping Rules

| Technical State | Repository Status |
| --- | --- |
| Uploaded | Processing |
| Queued | Processing |
| Processing | Processing |
| OCR | Processing |
| Extraction Result | Processing |
| Classification Result | Processing |
| Validation Result | Needs Review |
| Review Workbench | Needs Review |
| Workflow / Approval | Needs Review |
| Review Required | Needs Review |
| Completed | Completed |
| Failed | Failed |

The mapping is applied by the server; the client renders the business status it returns, and summary-card counts come from the server.

## Presentation Rules

- show only the business status in the repository list
- keep technical stages out of the repository status badge
- use confidence as a secondary signal, not as the primary repository state
- count summary cards by business status

## Confidence Guidance

- high confidence supports quick completion
- medium confidence should remain visible for triage
- low confidence should be highlighted as a review cue when relevant

## Acceptance Notes

The repository must never require the operator to interpret technical pipeline stages in order to decide what to do next.