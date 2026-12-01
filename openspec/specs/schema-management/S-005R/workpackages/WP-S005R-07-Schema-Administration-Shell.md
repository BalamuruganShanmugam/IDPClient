# WP-S005R-07 Schema Administration Shell

**Specification:** S-005R, sections 5
**Depends on:** WP-01
**Code area:** `src/modules/admin, src/app/routing, src/features/schema-management`
**Status:** Blocked (Package APIs). Needs Package Registry, Package Persistence and Package CRUD APIs. Design and mock only.

## Scope

- Replace the Schemas placeholder in `AdminPage.tsx` with a link into the new feature module.
- Add `/admin/schemas` and `/admin/schemas/:packageId` to `RouteConstants.ts` and routes.
- Create the `src/features/schema-management` module with a single API module, query hooks and permission guard.
- Leave all other Admin tabs untouched.

## Out Of Scope

- Any client-side classification, schema matching, validation, mapping, test execution, routing or lifecycle calculation.
- Changes to existing navigation, routes, filters, sorting, paging or review workflows.

## Acceptance Criteria

- Unauthorized users do not see Schemas.
- Other Admin tabs render as before (`AdminPage.test.tsx` passes).
- Routes load a placeholder page without errors.

## Definition Of Done

- Tests are written first and fail before the change.
- Syncfusion components from section 4 of the specification are used.
- Server contracts used by this package are confirmed against the server specification.
- Build, type check and the full existing test suite pass, with evidence recorded.
- Accessibility check done for keyboard and screen reader on new surfaces.
