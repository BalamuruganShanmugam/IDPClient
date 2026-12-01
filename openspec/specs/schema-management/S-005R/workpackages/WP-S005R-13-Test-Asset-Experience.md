# WP-S005R-13 Test Asset Experience

**Specification:** S-005R, sections 13.4
**Depends on:** WP-09
**Code area:** `src/features/schema-management/tests-assets`
**Status:** Blocked (Package APIs). Needs Package Registry, Package Persistence and Package CRUD APIs. Design and mock only.

## Scope

- Test list, add, edit, delete and view of Sample File Name, Expected Classification, Expected Schema, Expected Fields and Expected Json.
- Sample File is a name reference only. No upload, no file content.

## Out Of Scope

- Run Test, Execute Test, automated validation, assertion editors, test runtime and validation runtime until server support exists.
- Any client-side classification, schema matching, validation, mapping, test execution, routing or lifecycle calculation.
- Changes to existing navigation, routes, filters, sorting, paging or review workflows.

## Acceptance Criteria

- System packages use editable client UX. No Run or Execute action is rendered.
- Placeholder tests carry a Placeholder label.
- Sample File is edited as text only.

## Definition Of Done

- Tests are written first and fail before the change.
- Syncfusion components from section 4 of the specification are used.
- Server contracts used by this package are confirmed against the server specification.
- Build, type check and the full existing test suite pass, with evidence recorded.
- Accessibility check done for keyboard and screen reader on new surfaces.
