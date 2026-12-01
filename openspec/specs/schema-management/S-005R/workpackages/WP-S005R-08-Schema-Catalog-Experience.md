# WP-S005R-08 Schema Catalog Experience

**Specification:** S-005R, sections 6
**Depends on:** WP-07
**Code area:** `src/features/schema-management/catalog`
**Status:** Blocked (Package APIs). Needs Package Registry, Package Persistence and Package CRUD APIs. Design and mock only.

## Scope

- Server-paged `GridComponent` with the ten columns, toolbar, search, Source and Status filters.
- Enabled switch, row actions, skeleton, empty and error states.

## Out Of Scope

- Any client-side classification, schema matching, validation, mapping, test execution, routing or lifecycle calculation.
- Changes to existing navigation, routes, filters, sorting, paging or review workflows.

## Acceptance Criteria

- Columns and chips match section 6.
- System rows show View, not Edit.
- Switch follows the server response.
- Grid is operable by keyboard.

## Definition Of Done

- Tests are written first and fail before the change.
- Syncfusion components from section 4 of the specification are used.
- Server contracts used by this package are confirmed against the server specification.
- Build, type check and the full existing test suite pass, with evidence recorded.
- Accessibility check done for keyboard and screen reader on new surfaces.
