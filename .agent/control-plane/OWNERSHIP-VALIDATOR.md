# Ownership Validator

## Purpose

Validate feature ownership before implementation.

## Validation steps

1. Identify the feature.
2. Identify the owning module.
3. Identify the canonical specification.
4. Verify that the feature belongs to only one module.
5. Verify that the specification owner matches the module owner.

## Output format

```text
Feature: <feature>
Module: <module>
Specification: <spec>
Result: PASS | FAIL
Reason: <reason if fail>
```

## Example pass

```text
Feature: Repository Search
Module: Documents
Specification: S-003R
Result: PASS
```

## Example fail

```text
Feature: Approve Document
Module: Review
Specification: S-003R
Result: FAIL
Reason: Ownership violation
```
