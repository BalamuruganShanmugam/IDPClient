# Bold IDP Migration Plan

## Purpose

This document records recommended migration actions without deleting or moving files automatically.

## Migration entries

| Current location | Recommended location | Canonical owner | Migration reason | Risk |
|---|---|---|---|---|
| docs/harness/Product-Vision-Harness.md | openspec/vision/Product-Vision.md | Product / Governance | Remove source ambiguity and keep the canonical vision in OpenSpec | Low |
| docs/harness/Phase-0-Platform-Foundation-Harness.md | openspec/phase0/Phase-0-Platform-Foundation.md | Platform foundation | Keep the harness aligned to the canonical phase spec | Low |
| docs/harness/Phase-1-Core-IDP-Harness.md | openspec/phase1/Phase-1-Core-IDP.md | Core IDP | Keep the harness aligned to the canonical phase spec | Low |
| openspec/architecture/asynchronous-processing/S-003A-Client-Integration-Phase1.md | openspec/architecture/asynchronous-processing/S-003A-Client-Integration-Phase1.md | Processing | Canonical phase 1 anchor | Low |
| openspec/architecture/asynchronous-processing/Client-Phase-2-UX-Enhancements.md | openspec/architecture/asynchronous-processing/Client-Phase-2-UX-Enhancements.md | Processing | Identifier normalized to unique filename | Low |
| openspec/architecture/asynchronous-processing/Client-Validation.md | openspec/architecture/asynchronous-processing/Client-Validation.md | Processing | Identifier normalized to unique filename | Low |
| openspec/workpackages/product/Review-Workbench.md | openspec/workpackages/product/Review-Workbench.md | Review | Identifier normalized to unique filename | Low |
| openspec/workpackages/product/WP-011-Document-Viewer.md | openspec/workpackages/product/WP-011-Document-Viewer.md | Documents | Canonical document viewer work package | Low |
| .agent/governance templates | .agent/governance/*.md | Governance | Make governance files executable instead of template-only | Low |
| .reference_harness/harness-creator | retained as benchmark only | Harness reference | Keep as an external comparison baseline, not as live governance | Low |

## Migration guidance

1. Preserve existing files.
2. Add unique identifiers in future revisions.
3. Keep harness and specification boundaries explicit.
4. Track all future renames here before execution.
