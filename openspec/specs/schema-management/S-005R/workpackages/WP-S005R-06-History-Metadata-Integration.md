# WP-S005R-06 History Metadata Integration

**Specification:** S-005R, sections 14.2, 15.1
**Depends on:** WP-01
**Code area:** `src/features/history`
**Status:** Ready

## Scope

- Render ClassificationCompleted ("Document Classified"), ClassificationFailed, SchemaAssigned, ClassificationOverridden and, if the server adds it, DocumentStatusChanged, using the server event names in spec section 14.2. Show confidence, classification source and schema version from event metadata. Label backfilled events.
- Show confidence, classification source and schema version when present.
- Do not extend the text-pattern grouping in `historyUtils.ts` for these events.

## Out Of Scope

- Any client-side classification, schema matching, validation, mapping, test execution, routing or lifecycle calculation.
- Changes to existing navigation, routes, filters, sorting, paging or review workflows.

## Acceptance Criteria

- Each event type renders with its own label.
- Missing optional metadata is omitted, not guessed.
- History export still works.

## Definition Of Done

- Tests are written first and fail before the change.
- Syncfusion components from section 4 of the specification are used.
- Server contracts used by this package are confirmed against the server specification.
- Build, type check and the full existing test suite pass, with evidence recorded.
- Accessibility check done for keyboard and screen reader on new surfaces.
