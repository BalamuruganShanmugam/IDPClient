# WP-S005R-24 Package Version Management

**Specification:** S-005R, sections 9.3
**Depends on:** WP-08, WP-09
**Code area:** `src/features/schema-management/versions`
**Status:** Blocked (Package Status Lifecycle). Needs a package status beyond Enabled on the server.

## Scope

- View only. Show package version, schema version, created, modified and source in the catalog, header and details panel; reserve the future Version History slot.

## Out Of Scope

- Any client-side classification, schema matching, validation, mapping, test execution, routing or lifecycle calculation.
- Changes to existing navigation, routes, filters, sorting, paging or review workflows.

## Acceptance Criteria

- All five values show in all three locations.
- View only: no rollback or compare controls.

## Definition Of Done

- Tests are written first and fail before the change.
- Syncfusion components from section 4 of the specification are used.
- Server contracts used by this package are confirmed against the server specification.
- Build, type check and the full existing test suite pass, with evidence recorded.
- Accessibility check done for keyboard and screen reader on new surfaces.
