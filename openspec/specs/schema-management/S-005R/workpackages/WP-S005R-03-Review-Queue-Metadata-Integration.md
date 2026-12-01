# WP-S005R-03 Review Queue Metadata Integration

**Specification:** S-005R, sections 15.1
**Depends on:** WP-01
**Code area:** `src/features/review-workspace/queue, pages/ReviewQueuePage.tsx`
**Status:** Ready

## Scope

- Queue rows show document type, schema name, schema version and status from the formatter.
- Leave room in the row model for validation summary and confidence warning without adding them.
- Check the column change against S-004R before adding columns.

## Out Of Scope

- Any client-side classification, schema matching, validation, mapping, test execution, routing or lifecycle calculation.
- Changes to existing navigation, routes, filters, sorting, paging or review workflows.

## Acceptance Criteria

- Rows show placeholders for missing values.
- Queue filters, tabs, sorting and paging are unchanged.
- S-004R queue tests pass.

## Definition Of Done

- Tests are written first and fail before the change.
- Syncfusion components from section 4 of the specification are used.
- Server contracts used by this package are confirmed against the server specification.
- Build, type check and the full existing test suite pass, with evidence recorded.
- Accessibility check done for keyboard and screen reader on new surfaces.
