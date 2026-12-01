# WP-S005R-09 Schema Package Workspace

**Specification:** S-005R, sections 8
**Depends on:** WP-07, WP-08
**Code area:** `src/features/schema-management/workspace`
**Status:** Blocked (Package APIs). Needs Package Registry, Package Persistence and Package CRUD APIs. Design and mock only.

## Scope

- Splitter layout, header, manifest-driven `TreeViewComponent`, artifact tabs, validation panel, unsaved-change prompt, system governance banner, conflict banner.

## Out Of Scope

- Any client-side classification, schema matching, validation, mapping, test execution, routing or lifecycle calculation.
- Changes to existing navigation, routes, filters, sorting, paging or review workflows.

## Acceptance Criteria

- Tree comes from the manifest.
- System governance banner shows for System. Archived packages are read-only and block editing.
- Leaving with unsaved changes prompts.
- Unknown artifact kinds open read-only.

## Definition Of Done

- Tests are written first and fail before the change.
- Syncfusion components from section 4 of the specification are used.
- Server contracts used by this package are confirmed against the server specification.
- Build, type check and the full existing test suite pass, with evidence recorded.
- Accessibility check done for keyboard and screen reader on new surfaces.
