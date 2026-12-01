# WP-S005R-11 classifier.json Designer

**Specification:** S-005R, sections 13.2
**Depends on:** WP-09
**Code area:** `src/features/schema-management/classifier-designer`
**Status:** Blocked (Package APIs). Needs Package Registry, Package Persistence and Package CRUD APIs. Design and mock only.

## Scope

- Keyword chips with weights, regex grid, example phrases, threshold slider, LLM escalation switch and threshold, JSON view.
- No classifier runtime, AI runtime controls or scoring engine controls.

## Out Of Scope

- Any client-side classification, schema matching, validation, mapping, test execution, routing or lifecycle calculation.
- Changes to existing navigation, routes, filters, sorting, paging or review workflows.

## Acceptance Criteria

- System packages use editable client UX. Slider range comes from the server.
- No regex testing or classification preview exists on the client.
- Save round-trips through the server.

## Definition Of Done

- Tests are written first and fail before the change.
- Syncfusion components from section 4 of the specification are used.
- Server contracts used by this package are confirmed against the server specification.
- Build, type check and the full existing test suite pass, with evidence recorded.
- Accessibility check done for keyboard and screen reader on new surfaces.
