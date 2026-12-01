# WP-S005R-18 Custom Schema Creation Experience

**Specification:** S-005R, sections 7.1, 7.5
**Depends on:** WP-15
**Code area:** `src/features/schema-management/create`
**Status:** Blocked (Custom Document Types). Needs server vocabulary expansion or dynamic document type registration.

## Scope

- Custom type branch of the dialog: Document Type Name and Description, Tenant Defined source.

## Out Of Scope

- Any client-side classification, schema matching, validation, mapping, test execution, routing or lifecycle calculation.
- Changes to existing navigation, routes, filters, sorting, paging or review workflows.

## Acceptance Criteria

- Switching type clears the document type value.
- Name and length validation use `FormValidator`.
- Created package source is Tenant Defined.

## Definition Of Done

- Tests are written first and fail before the change.
- Syncfusion components from section 4 of the specification are used.
- Server contracts used by this package are confirmed against the server specification.
- Build, type check and the full existing test suite pass, with evidence recorded.
- Accessibility check done for keyboard and screen reader on new surfaces.
