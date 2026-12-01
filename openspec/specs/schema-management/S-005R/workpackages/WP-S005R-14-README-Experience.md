# WP-S005R-14 README Experience

**Specification:** S-005R, sections 13.5
**Depends on:** WP-09
**Code area:** `src/features/schema-management/readme`
**Status:** Blocked (Package APIs). Needs Package Registry, Package Persistence and Package CRUD APIs. Design and mock only.

## Scope

- Markdown viewer and editor limited to Business Description, Schema Description, Field Notes, Version Notes, ERP Notes, Migration Notes and Known Issues, with sanitized rendering.
- No custom, runtime, execution, workflow or approval note sections.

## Out Of Scope

- Any client-side classification, schema matching, validation, mapping, test execution, routing or lifecycle calculation.
- Changes to existing navigation, routes, filters, sorting, paging or review workflows.

## Acceptance Criteria

- System packages use editable client UX. Scripts and raw HTML are not rendered.
- Save round-trips through the server.
- Editor is keyboard accessible.

## Definition Of Done

- Tests are written first and fail before the change.
- Syncfusion components from section 4 of the specification are used.
- Server contracts used by this package are confirmed against the server specification.
- Build, type check and the full existing test suite pass, with evidence recorded.
- Accessibility check done for keyboard and screen reader on new surfaces.
