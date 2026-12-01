# Master DRS Generation Prompt

Generate a DRS for Bold IDP using the approved specification sources.

## Required inputs

- BRD
- HLR
- Product Vision
- Architecture Principles
- Development Standards
- Coding Standards
- Relevant module catalog entry

## Output expectations

Produce a DRS that includes:

- purpose
- scope
- user journeys
- functional requirements
- non-functional requirements
- UI states
- error and fallback states
- API or service contracts if applicable
- test considerations
- acceptance criteria
- open decisions

## Rules

- Do not invent requirements.
- Preserve tenant isolation and security expectations.
- Keep scope aligned to the active phase.
- Distinguish clearly between product requirements and implementation assumptions.
- Mark unresolved items for follow-up rather than resolving them silently.

## Deliverable style

- Use clear headings.
- Keep requirements traceable.
- Prefer concise, testable statements.
- Keep UI and API behavior explicit.
