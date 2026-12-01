# WP-S005R-04 Review Workspace Metadata Integration

**Specification:** S-005R, sections 15.1
**Depends on:** WP-01
**Code area:** `src/features/review-workspace/components`
**Status:** Ready

## Scope

- Workspace header and `ClassificationSummaryPanel` show document type, schema, version, confidence and status from server metadata.

## Out Of Scope

- Any client-side classification, schema matching, validation, mapping, test execution, routing or lifecycle calculation.
- Changes to existing navigation, routes, filters, sorting, paging or review workflows.

## Acceptance Criteria

- Header shows placeholders when data is missing.
- Lock, save, approve and reject flows are unchanged.
- Existing workspace tests pass.

## Definition Of Done

- Tests are written first and fail before the change.
- Syncfusion components from section 4 of the specification are used.
- Server contracts used by this package are confirmed against the server specification.
- Build, type check and the full existing test suite pass, with evidence recorded.
- Accessibility check done for keyboard and screen reader on new surfaces.
