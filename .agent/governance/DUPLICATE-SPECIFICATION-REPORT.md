# Bold IDP Duplicate Specification Report

## Summary

The repository contains overlapping and duplicated specification identifiers. None of these files should be deleted automatically.

## Findings

| Specification A | Specification B | Conflict | Canonical owner | Impact | Risk | Recommended action |
|---|---|---|---|---|---|---|
| S-003A Client Integration - Phase 1 | S-003A Client Integration - Phase 2 | Same specification identifier reused for a different phase file | Processing | Routing ambiguity and discoverability loss | High | Keep both files, record them as a phase family, and plan unique identifiers in a future migration |
| S-003A Client Integration - Phase 2 | S-003A Client Integration - Phase 3 | Same specification identifier reused again | Processing | Validation and implementation traceability become unclear | High | Preserve content, annotate as phase extensions, and normalize naming later |
| WP-011 Review Workbench | WP-011 Document Viewer | Duplicate work package number with different scopes | Review / Documents | Work package references become ambiguous | High | Retain both files, assign unique IDs in the migration plan |
| docs/harness/Product-Vision-Harness.md | openspec/vision/Product-Vision.md | Overlapping product vision guidance | Product / Governance | Dual-source drift risk | Medium | Keep docs/harness as control-plane baseline and openspec as canonical specification source |
| docs/harness/Phase-0-Platform-Foundation-Harness.md | openspec/phase0/Phase-0-Platform-Foundation.md | Overlapping phase guidance | Platform foundation | Potential update drift | Medium | Treat openspec as specification source of truth and harness as delivery baseline |
| docs/harness/Phase-1-Core-IDP-Harness.md | openspec/phase1/Phase-1-Core-IDP.md | Overlapping phase guidance | Core IDP | Potential update drift | Medium | Keep both, but require change traceability between them |

## Notes

- Overlap is acceptable when one file is a harness or delivery baseline and the other is the canonical specification.
- The repository currently has identifier duplication, not file corruption.
