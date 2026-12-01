# WP-S005R-15 Schema Creation Experience

**Specification:** S-005R, sections 7.1–7.4
**Depends on:** WP-08
**Code area:** `src/features/schema-management/create`
**Status:** Blocked (Package APIs). Needs Package Registry, Package Persistence and Package CRUD APIs. Design and mock only.

## Scope

- New Schema dialog, System type with server options, preview, template awareness, create call, open workspace.

## Out Of Scope

- Any client-side classification, schema matching, validation, mapping, test execution, routing or lifecycle calculation.
- Changes to existing navigation, routes, filters, sorting, paging or review workflows.

## Acceptance Criteria

- Request contains metadata only.
- Preview is read-only and never saved.
- Server field errors appear in the dialog.
- New package opens in the workspace showing its Enabled state only.

## Definition Of Done

- Tests are written first and fail before the change.
- Syncfusion components from section 4 of the specification are used.
- Server contracts used by this package are confirmed against the server specification.
- Build, type check and the full existing test suite pass, with evidence recorded.
- Accessibility check done for keyboard and screen reader on new surfaces.
