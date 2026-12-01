# Generate SSO Module

Generate the Phase 0 SSO module for Bold IDP.

## Goal

Create the single sign-on module boundary for approved identity-provider flows.

## Include

- SSO entry points
- provider selection
- callback handling
- safe failure states
- unit tests

## Constraints

- Preserve secure fallback behavior.
- Do not expose tokens, claims, or provider secrets.
- Keep the design aligned to approved identity requirements.

## Expected output

Generate the SSO pages, components, services, state, and tests.
