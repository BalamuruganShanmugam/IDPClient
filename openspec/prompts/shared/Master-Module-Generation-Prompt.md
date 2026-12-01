# Master Module Generation Prompt

Generate a module specification or implementation plan for Bold IDP using approved OpenSpec sources.

## Required inputs

- BRD
- HLR
- Product Vision
- Architecture Principles
- Development Standards
- Coding Standards
- Relevant DRS
- Relevant module catalog entry

## Output expectations

Produce a module-oriented artifact that includes:

- module purpose
- boundaries
- dependencies
- state model
- screens or routes
- data contracts
- service boundaries
- validation rules
- error states
- accessibility notes
- test coverage expectations

## Rules

- Do not expand scope outside the approved phase.
- Do not bypass security, tenancy, or audit requirements.
- Keep the module aligned to the architecture and prompt structure.
- If mock data is required, label it explicitly as mock or demo data.

## Deliverable style

- Keep the output reusable as a versioned project asset.
- Prefer implementation-ready detail without inventing APIs.
- Call out assumptions and open questions clearly.
