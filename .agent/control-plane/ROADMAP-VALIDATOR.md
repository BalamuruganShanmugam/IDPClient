# Roadmap Validator

## Purpose

Validate that a feature is planned in the correct delivery phase.

## Validation steps

1. Identify the feature.
2. Identify the module.
3. Resolve the roadmap phase.
4. Verify the phase exists.
5. Verify the dependency chain is complete.
6. Verify the implementation order is correct.

## Output format

```text
Feature: <feature>
Phase: <phase>
Order: PASS | FAIL
Result: PASS | FAIL
Reason: <reason if fail>
```

## Blocking rule

If a feature belongs to a later phase than the current roadmap allows, implementation is blocked until the prerequisite phase is specified and approved.
