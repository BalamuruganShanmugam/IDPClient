# Architecture Boundary Validator

## Purpose

Validate that requested work stays within Bold IDP frontend architecture boundaries.

## Validation rules

1. Client code may own UI, routing, state, validation, and user experience.
2. Client code may consume backend APIs, but may not own backend processing logic.
3. Repository and Review must remain separate responsibilities.
4. Processing may surface status, but may not absorb review or repository ownership.
5. No feature may introduce server-only responsibilities into the client repository.

## Output format

```text
Feature: <feature>
Boundary: PASS | FAIL
Reason: <reason if fail>
```

## Example fail conditions

- UI component attempts to own OCR processing logic
- repository page attempts to own review approval logic
- implementation adds backend service behavior to the client repo
