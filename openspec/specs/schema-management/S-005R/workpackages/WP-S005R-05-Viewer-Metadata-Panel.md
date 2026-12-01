# WP-S005R-05 Viewer Metadata Panel

**Specification:** S-005R, sections 15.1, 15.3
**Depends on:** WP-01
**Code area:** `src/features/review-workspace/components, viewer`
**Status:** Ready

## Scope

- Show document name, type, classification confidence, schema, version and lifecycle status in the viewer header or a metadata sidebar.
- Use `ChipListComponent` and `TooltipComponent`.
- Choose header or sidebar in the work package review and record the choice.

## Out Of Scope

- Any client-side classification, schema matching, validation, mapping, test execution, routing or lifecycle calculation.
- Changes to existing navigation, routes, filters, sorting, paging or review workflows.

## Acceptance Criteria

- Panel is keyboard reachable and has accessible names.
- Viewer zoom, page and highlight behaviour is unchanged (characterization tests pass).

## Definition Of Done

- Tests are written first and fail before the change.
- Syncfusion components from section 4 of the specification are used.
- Server contracts used by this package are confirmed against the server specification.
- Build, type check and the full existing test suite pass, with evidence recorded.
- Accessibility check done for keyboard and screen reader on new surfaces.
