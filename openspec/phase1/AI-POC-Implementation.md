# Bold IDP AI POC Implementation

## Purpose

Define a proof-of-concept (POC) for the AI implementation path in Bold IDP.
This document keeps the scope intentionally narrow so the team can validate the AI workflow, user experience, and data flow before production hardening.

This POC is aligned to the following source documents:

- [Business Requirements](../../docs/brd/Business-Requirements.md)
- [Phase 0 Platform Foundation HLR](../../docs/hlr/Phase0-Platform-Foundation-HLR.md)
- [Phase 1 Core IDP HLR](../../docs/hlr/Phase1-Core-IDP-HLR.md)
- [Product Vision](../vision/Product-Vision.md)
- [Phase 1 Core IDP](Phase-1-Core-IDP.md)
- [AI Generation Rules](../standards/AI-Generation-Rules.md)

## POC objective

Validate that Bold IDP can present an AI-assisted document processing experience with:

- mocked login and tenant context
- placeholder data for users, documents, schemas, and destinations
- AI-assisted classification and extraction flows
- review of AI suggestions before approval
- safe handling of missing, loading, and error states

## POC scope

### In scope

- mock authentication and login state
- mock tenant selection and role assignment
- document upload using sample files or seeded fixtures
- AI-assisted document classification
- AI-assisted field suggestion and extraction preview
- review screen with editable fields and confidence indicators
- placeholder schema data for a small number of document types
- placeholder destination configuration display
- basic audit-style event logging for the POC flow
- UI states for loading, empty, success, and error

### Out of scope

- real identity provider integration
- production authorization and RBAC enforcement
- real tenant provisioning
- real OCR or external model connectivity if not required for the demo
- production secrets handling
- production exports to ERP, CRM, or storage systems
- retention, billing, and compliance hardening
- multi-region or high-availability concerns

## POC user journey

1. User opens the app.
2. Mock login returns a preconfigured role and tenant.
3. User uploads a sample document.
4. The POC shows AI-generated document type and field suggestions.
5. User reviews and adjusts the suggestions.
6. User approves the result.
7. The app shows a placeholder export status and summary outcome.

## Mock data approach

The POC may use static fixtures or local test data for all non-production dependencies.

### Mock login data

Use a predefined set of users such as:

- Tenant Administrator
- Schema Designer
- Manual Review Operator
- Processing Supervisor
- Read-only Viewer

Each mock user should include:

- display name
- email
- role
- tenant name
- tenant id
- permitted screens

### Placeholder business data

Use seeded values for:

- document types
- field definitions
- confidence scores
- extracted values
- review comments
- export destinations
- audit events

### Placeholder document examples

Use a limited sample set, for example:

- invoice
- receipt
- contract
- insurance claim

## AI POC behavior

The AI POC should demonstrate the following behavior:

- classify a sample document into a known type or unknown
- show suggested fields with confidence values
- mark low-confidence values for review
- allow manual override of AI suggestions
- preserve original values and corrected values in the demo state
- show a non-production explanation for how the result was produced

If an external model is not available, the POC may return deterministic mock AI output for the same seeded input.

## UI placement requirements

The POC should include the minimum required screens or placeholders for:

- login page
- home or landing page after login
- document upload view
- AI result view
- review workspace
- placeholder admin or configuration view
- placeholder export status view

## Placeholder and mock requirements

The POC must clearly indicate when data is simulated.

Required cues:

- mock login banner or badge
- sample data labels on seeded records
- demo-only indicator on AI results
- placeholder labels for unfinished sections

This avoids confusing POC data with live tenant data.

## Security and control expectations

Even in POC form, the following controls should remain visible in design:

- tenant-aware state
- role-aware UI gating
- no secrets in the UI
- no raw tokens in logs
- safe error messages
- explicit distinction between mocked and real integration points

## Success criteria

The POC is successful if it can demonstrate:

- a user can log in with mock credentials
- a user can upload or select a sample document
- the AI flow produces visible suggestions
- the user can edit AI suggestions before approval
- the application can display placeholder export and audit outcomes
- the demo remains understandable without production dependencies

## Open decisions

- which AI task is shown first in the POC: classification, extraction, or assistant flow
- whether the POC uses fully static fixtures or a lightweight mock API
- whether the login experience is a modal, dedicated screen, or route-based page
- which sample document types should be included in the demo set

## Recommended next step

After the POC is validated, convert the approved mock flows into implementation tasks and define the production-ready authentication, tenant, and AI service boundaries.
