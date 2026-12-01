# CLIENTPKG-007 Foundation Alignment - Client Implementation

## Scope

This work package covers client-side foundation alignment only.

### Included

- Shared document DTO/model scaffolding
- Repository and processing-status contract alignment
- Document workspace foundation
- Document-scoped route scaffolding
- Reusable lifecycle timeline component
- Foundation documentation updates

### Excluded

- Classification business logic
- Extraction business logic
- Review decision logic
- Audit processing logic
- Approval workflow implementation beyond placeholders

## Target client contract

- Repository items expose `documentStatus`, `currentStage`, and `progress`
- Status pages use a lifecycle timeline with stage-aware progress
- Workspace routes resolve under `/documents/{documentId}`
- Future document sections remain placeholder-only until the next work package

## Acceptance summary

1. Shared DTOs exist under `src/features/documents/models`.
2. Repository and status views can consume the same lifecycle vocabulary.
3. The workspace shows Overview and Status as implemented views.
4. Classification, Extraction, Review, and Audit routes are scaffolded but not implemented.
5. Architecture notes describe the lifecycle model and navigation contract.
