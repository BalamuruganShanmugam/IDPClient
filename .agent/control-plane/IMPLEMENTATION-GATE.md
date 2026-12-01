# Implementation Gate

## Purpose

This file defines the mandatory pass/fail gate before any implementation work begins.

## Gate rules

Before coding starts, resolve all of the following:

1. Module owner
2. Specification owner
3. Roadmap phase
4. Dependencies
5. Ownership validation
6. Roadmap validation
7. Dependency validation
8. Architecture boundary validation
9. Gate result

## Output

The gate must return one of the following outcomes only:

- PASS
- FAIL

## Fail conditions

The gate fails when any of the following are true:

- ownership violation
- specification violation
- dependency violation
- roadmap violation
- architecture violation
- ambiguous routing
- unresolved conflict in governance reports

## Required evidence

Implementation may proceed only when the control-plane validators provide traceable evidence that the feature belongs to one module and one specification path.
