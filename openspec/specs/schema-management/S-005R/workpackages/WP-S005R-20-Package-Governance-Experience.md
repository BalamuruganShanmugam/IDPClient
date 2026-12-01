# WP-S005R-20 Package Governance Experience

**Specification:** S-005R, sections 16
**Depends on:** WP-16
**Code area:** `src/features/schema-management/governance`
**Status:** Blocked (Package APIs). Needs Package Registry, Package Persistence and Package CRUD APIs. Design and mock only.

## Scope

- Duplicate dialog and flow from any package, with the recommended path message for System packages.
- Governance summary in package details.

## Out Of Scope

- Any client-side classification, schema matching, validation, mapping, test execution, routing or lifecycle calculation.
- Changes to existing navigation, routes, filters, sorting, paging or review workflows.

## Acceptance Criteria

- Duplicate creates a Tenant Defined package returned by the server.
- System packages use editable client UX. Duplicate is available on System packages.

## Definition Of Done

- Tests are written first and fail before the change.
- Syncfusion components from section 4 of the specification are used.
- Server contracts used by this package are confirmed against the server specification.
- Build, type check and the full existing test suite pass, with evidence recorded.
- Accessibility check done for keyboard and screen reader on new surfaces.
