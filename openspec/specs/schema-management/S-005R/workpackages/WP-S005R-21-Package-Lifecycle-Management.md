# WP-S005R-21 Package Lifecycle Management

**Specification:** S-005R, sections 9
**Depends on:** WP-08, WP-16
**Code area:** `src/features/schema-management/lifecycle`
**Status:** Completed. The current server contract supports Enabled and Disabled only; Draft, Archived and Approval stay reserved for a future contract.

## Scope

- Enabled switch, activation flow, rejection handling, actions from `allowedActions`. Draft, Archived and Approval stay reserved.

## Out Of Scope

- Any client-side classification, schema matching, validation, mapping, test execution, routing or lifecycle calculation.
- Changes to existing navigation, routes, filters, sorting, paging or review workflows.

## Acceptance Criteria

- Only the Boolean Enabled state renders. Draft, Archived and Approval are not rendered until the server adds them.
- A refused enable reverts the switch and shows the server reason.
- No status other than Enabled or Disabled is shown or computed.

## Definition Of Done

- Tests are written first and fail before the change.
- Syncfusion components from section 4 of the specification are used.
- Server contracts used by this package are confirmed against the server specification.
- Build, type check and the full existing test suite pass, with evidence recorded.
- Accessibility check done for keyboard and screen reader on new surfaces.
