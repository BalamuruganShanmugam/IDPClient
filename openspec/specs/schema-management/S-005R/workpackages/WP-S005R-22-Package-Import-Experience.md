# WP-S005R-22 Package Import Experience

**Specification:** S-005R, sections 10
**Depends on:** WP-08
**Code area:** `src/features/schema-management/import`
**Status:** Design-ready shell only. Server import execution remains blocked (Package APIs). Needs Package Registry, Package Persistence, Package CRUD and Package Import APIs for a full runtime implementation.

## Scope

- Import dialog shell, file selection, validation summary, confirm, and workspace launch wiring as UI-only contract handling.

## Out Of Scope

- Any client-side classification, schema matching, validation, mapping, test execution, routing or lifecycle calculation.
- Changes to existing navigation, routes, filters, sorting, paging or review workflows.

## Acceptance Criteria

- Errors disable Import; warnings allow it.
- The client never reads ZIP contents.
- Imported package opens in the workspace from a mock-backed response.

## Definition Of Done

- Tests are written first and fail before the change.
- Syncfusion components from section 4 of the specification are used.
- Server contracts used by this package are confirmed against the server specification.
- Build, type check and the full existing test suite pass, with evidence recorded.
- Accessibility check done for keyboard and screen reader on new surfaces.
