# WP-S005R-23 Package Export Experience

**Specification:** S-005R, sections 11
**Depends on:** WP-08
**Code area:** `src/features/schema-management/export`
**Status:** Blocked (Package APIs). Needs Package Registry, Package Persistence and Package CRUD APIs. Design and mock only.

## Scope

- Export action in catalog and workspace; download of the server ZIP; error toast.

## Out Of Scope

- Any client-side classification, schema matching, validation, mapping, test execution, routing or lifecycle calculation.
- Changes to existing navigation, routes, filters, sorting, paging or review workflows.

## Acceptance Criteria

- Exports work for all three sources.
- The client builds no archive.
- Large files stream without freezing the page.

## Definition Of Done

- Tests are written first and fail before the change.
- Syncfusion components from section 4 of the specification are used.
- Server contracts used by this package are confirmed against the server specification.
- Build, type check and the full existing test suite pass, with evidence recorded.
- Accessibility check done for keyboard and screen reader on new surfaces.
