# WP-S005R-10 schema.json Designer

**Specification:** S-005R, sections 13.1
**Depends on:** WP-09
**Code area:** `src/features/schema-management/schema-designer`
**Status:** Blocked (Package APIs). Needs Package Registry, Package Persistence and Package CRUD APIs. Design and mock only.

## Scope

- Field grid with add, edit, delete and reorder; JSON view toggle; save and server error display.

## Out Of Scope

- Any client-side classification, schema matching, validation, mapping, test execution, routing or lifecycle calculation.
- Changes to existing navigation, routes, filters, sorting, paging or review workflows.

## Acceptance Criteria

- System packages support full editing UX. Edits are sent to the server and the response replaces local state.
- Server field errors appear on the row.
- No client check of pattern validity.

## Definition Of Done

- Tests are written first and fail before the change.
- Syncfusion components from section 4 of the specification are used.
- Server contracts used by this package are confirmed against the server specification.
- Build, type check and the full existing test suite pass, with evidence recorded.
- Accessibility check done for keyboard and screen reader on new surfaces.
