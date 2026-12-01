# Bold IDP Harness Guidelines

## Purpose

This document defines routing, ownership, and implementation governance for the Bold IDP control plane.

## Required reading order

1. ARCHITECTURE-INDEX.md
2. MODULE-OWNERSHIP.md
3. SPECIFICATION-OWNERSHIP.md
4. IMPLEMENTATION-ROADMAP.md
5. Target specification or work package

## Routing rules

| Feature area | Route to | Do not route to |
|---|---|---|
| Upload, repository, search, filtering, document navigation, export | Documents | Review |
| Queued, processing, OCR, classification, extraction, status | Processing | Review or Documents ownership |
| Needs Review, In Review, Approved, Rejected, approve, reject, save draft | Review | Documents or Processing ownership |
| Validation rules and validation outcomes | Validation | Review approval logic |
| Authentication, SSO, RBAC, tenant, organization, audit, notifications, admin | Phase 0 foundation modules | Document lifecycle modules |
| Analytics and monitoring | Analytics / Monitoring | Transactional workflow modules |

## AI agent behavior

- Always resolve module owner first.
- Then resolve specification owner.
- Then resolve roadmap phase.
- Then resolve dependencies.
- Stop and escalate if the feature crosses ownership lanes.
- Do not invent scope outside the current phase.
- Do not silently merge conflicting specifications.

## Conflict resolution

When conflicts are detected:

1. Preserve existing repository content.
2. Identify the canonical owner.
3. Record the conflict in DUPLICATE-SPECIFICATION-REPORT.md.
4. Record the migration recommendation in MIGRATION-PLAN.md.
5. Block implementation until the ownership chain is clear.

## Implementation gate rule

No implementation may begin until all of the following pass:

- module ownership validation
- specification ownership validation
- roadmap validation
- dependency validation
- harness gate validation

## Governance policy

The harness must prefer additive governance over destructive refactoring.

It may recommend moves, renames, and consolidation, but it must not perform them automatically.
