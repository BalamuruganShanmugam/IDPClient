# WP-S005R-02 Repository Metadata Integration

**Specification:** S-005R, sections 15.1, 15.3
**Depends on:** WP-01
**Code area:** `src/features/document-inbox`
**Status:** Ready

## Scope

- Repository grid reads type, schema, version and confidence through the formatter.
- Replace the fixed document type filter options with the server list.
- Fix the confidence column to use the single declared scale.

## Out Of Scope

- Any client-side classification, schema matching, validation, mapping, test execution, routing or lifecycle calculation.
- Changes to existing navigation, routes, filters, sorting, paging or review workflows.

## Acceptance Criteria

- Grid shows placeholders for missing values.
- Custom document types appear in the filter.
- Filters, sorting, paging and CSV export behave as before.

## Definition Of Done

- Tests are written first and fail before the change.
- Syncfusion components from section 4 of the specification are used.
- Server contracts used by this package are confirmed against the server specification.
- Build, type check and the full existing test suite pass, with evidence recorded.
- Accessibility check done for keyboard and screen reader on new surfaces.
