# WP-S005R-16 Governance & Package Restrictions

**Specification:** S-005R, sections 8.4, 16
**Depends on:** WP-08, WP-09
**Code area:** `src/features/schema-management/governance`
**Status:** Blocked (Package APIs). Needs Package Registry, Package Persistence and Package CRUD APIs. Design and mock only.

## Scope

- Central action policy that reads `canEdit` and `allowedActions` from the server and drives catalog and workspace controls.
- Banners and tooltips explaining restrictions.

## Out Of Scope

- Any client-side classification, schema matching, validation, mapping, test execution, routing or lifecycle calculation.
- Changes to existing navigation, routes, filters, sorting, paging or review workflows.

## Acceptance Criteria

- System packages use editable client UX; server governance decides the final action set.
- Archived packages are read-only. System packages remain editable in the client authoring experience.
- The policy computes nothing from source and status itself.

## Definition Of Done

- Tests are written first and fail before the change.
- Syncfusion components from section 4 of the specification are used.
- Server contracts used by this package are confirmed against the server specification.
- Build, type check and the full existing test suite pass, with evidence recorded.
- Accessibility check done for keyboard and screen reader on new surfaces.
