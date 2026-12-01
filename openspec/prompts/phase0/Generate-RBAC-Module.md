# Generate RBAC Module

Generate the Phase 0 RBAC module for Bold IDP.

## Goal

Create role-aware navigation and access presentation aligned to the approved access-control model.

## Include

- role-aware screens
- access checks
- protected routes
- support-safe denial states
- unit tests

## Constraints

- Keep authorization tenant-scoped.
- Do not expose policy internals.
- Preserve read-only behavior where required.

## Expected output

Generate the RBAC pages, components, services, state, and tests.
