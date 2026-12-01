# WP-S005R-01 Metadata Consumption Foundation

**Specification:** S-005R, sections 2, 14.1, 15.2, 15.4
**Depends on:** none
**Code area:** `src/modules/document-repository, src/features/review-workspace/mappers`
**Status:** Ready

## Scope

- Add the typed document metadata model (`documentType`, `classificationConfidence`, `schemaName`, `schemaVersion`, `lifecycleStatus`).
- Add one formatter that returns server values or the placeholders `—` and `Not Available`.
- Remove `SCHEMA_BY_TYPE`, name guessing, file-format filtering and the `Invoice` defaults from `src/modules/document-repository/documentMetadata.ts`, and point current callers at the formatter.
- Confirm the confidence scale (0–1) with the server specification and record it in the model.
- Confirm the Syncfusion packages needed by later packages are installed.

## Out Of Scope

- Any client-side classification, schema matching, validation, mapping, test execution, routing or lifecycle calculation.
- Changes to existing navigation, routes, filters, sorting, paging or review workflows.

## Acceptance Criteria

- Formatter returns `—` for missing type, schema and version, `Not Available` for missing confidence.
- Formatter never returns a value the input did not contain.
- Confidence 0.62 renders 62%.
- Existing Repository and Review Queue tests still pass.

## Definition Of Done

- Tests are written first and fail before the change.
- Syncfusion components from section 4 of the specification are used.
- Server contracts used by this package are confirmed against the server specification.
- Build, type check and the full existing test suite pass, with evidence recorded.
- Accessibility check done for keyboard and screen reader on new surfaces.
