# WP-S005R-12 Mapping Registry Experience

**Specification:** S-005R, sections 13.3
**Depends on:** WP-09, WP-10
**Code area:** `src/features/schema-management/mappings`
**Status:** Blocked (Package APIs). Needs Package Registry, Package Persistence and Package CRUD APIs. Design and mock only.

## Scope

- Per-destination mapping grid with the six destinations and seven transforms; schema field list from saved `schema.json`; custom destination.

## Out Of Scope

- Any client-side classification, schema matching, validation, mapping, test execution, routing or lifecycle calculation.
- Changes to existing navigation, routes, filters, sorting, paging or review workflows.

## Acceptance Criteria

- System packages use editable client UX. Transform list is complete.
- Mapping warnings from the server are shown.
- No mapping is executed on the client.

## Definition Of Done

- Tests are written first and fail before the change.
- Syncfusion components from section 4 of the specification are used.
- Server contracts used by this package are confirmed against the server specification.
- Build, type check and the full existing test suite pass, with evidence recorded.
- Accessibility check done for keyboard and screen reader on new surfaces.
