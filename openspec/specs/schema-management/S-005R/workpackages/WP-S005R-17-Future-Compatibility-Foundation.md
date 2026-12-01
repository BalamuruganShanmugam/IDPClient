# WP-S005R-17 Future Compatibility Foundation

**Specification:** S-005R, sections 20, 15.7
**Depends on:** WP-07
**Code area:** `src/features/schema-management`
**Status:** Blocked (Package APIs). Needs Package Registry, Package Persistence and Package CRUD APIs. Design and mock only.

## Scope

- Confirm extension points: manifest-driven tree, single API module, single formatter, reserved Version History tab slot, retained dashboard fields.
- Document them in the module README.
- Add the single capability check that drives the "not yet available" notice (spec section 1.5).

## Out Of Scope

- Any client-side classification, schema matching, validation, mapping, test execution, routing or lifecycle calculation.
- Changes to existing navigation, routes, filters, sorting, paging or review workflows.

## Acceptance Criteria

- No new runtime behaviour.
- Full existing suite passes.

## Definition Of Done

- Tests are written first and fail before the change.
- Syncfusion components from section 4 of the specification are used.
- Server contracts used by this package are confirmed against the server specification.
- Build, type check and the full existing test suite pass, with evidence recorded.
- Accessibility check done for keyboard and screen reader on new surfaces.
