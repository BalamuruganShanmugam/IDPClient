# Dependency Validator

## Purpose

Validate specification and module dependencies before implementation.

## Validation steps

1. Identify the requested feature.
2. Resolve its canonical specification.
3. Identify required modules.
4. Identify required lower-level specifications.
5. Confirm prerequisite capabilities already exist.

## Output format

```text
Feature: <feature>
Dependencies: <list>
Result: PASS | FAIL
Reason: <reason if fail>
```

## Blocking rule

If a dependency is missing, the feature must be parked and the missing prerequisite must be recorded in the governance reports.
