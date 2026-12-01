# Bold IDP Specification Ownership

## Purpose

This document maps specifications to their canonical module owners and records known ownership conflicts.

## Ownership hierarchy

Module ownership
↓
Specification ownership
↓
Implementation

## Canonical specification map

| Specification | Canonical owner | Notes |
|---|---|---|
| openspec/vision/Product-Vision.md | Governance / Product | Product direction source |
| openspec/phase0/Phase-0-Platform-Foundation.md | Governance / Platform foundation | Phase 0 foundation spec |
| openspec/phase1/Phase-1-Core-IDP.md | Governance / Core IDP planning | Phase 1 program spec |
| openspec/architecture/Architecture-Principles.md | Architecture | Frontend architecture baseline |
| openspec/architecture/Api-Integration-Map.md | Integrations | API route and service contract map |
| openspec/architecture/Api-Mock-Contract-List.md | Integrations | Mock contract registry |
| openspec/catalogs/Phase-0-Module-Catalog.md | Governance | Phase 0 module registry |
| openspec/catalogs/Phase-1-Module-Catalog.md | Governance | Phase 1 module registry |
| openspec/agents/Agent-Catalog.md | Governance / Harness | AI agent authority registry |
| openspec/architecture/repository/S-003R-Enterprise-Repository-Experience.md | Documents | Canonical repository experience spec |
| openspec/architecture/review-experience/S-004R-Enterprise-Review-Experience.md | Review | Canonical review experience spec |
| openspec/architecture/asynchronous-processing/S-003A-Client-Integration-Phase1.md | Processing | Canonical S-003A phase 1 file |
| openspec/architecture/asynchronous-processing/Client-Phase-2-UX-Enhancements.md | Processing | Phase 2 extension of the asynchronous processing family |
| openspec/architecture/asynchronous-processing/Client-Validation.md | Processing | Phase 3 validation of the asynchronous processing family |
| openspec/workpackages/foundation/WP-001-Application-Shell.md | Platform Shell | Foundation work package |
| openspec/workpackages/foundation/WP-002-Authentication.md | Authentication / Identity | Foundation work package |
| openspec/workpackages/product/WP-006-Document-Repository.md | Documents | Repository work package |
| openspec/workpackages/product/WP-007-Processing-Status.md | Processing | Processing status work package |
| openspec/workpackages/product/WP-008-Classification-Viewer.md | Processing | Classification UI work package |
| openspec/workpackages/product/WP-009-Extraction-Viewer.md | Processing | Extraction UI work package |
| openspec/workpackages/product/WP-010-Validation-Experience.md | Validation | Validation UI work package |
| openspec/workpackages/product/Review-Workbench.md | Review | Review work package |
| openspec/workpackages/product/WP-011-Document-Viewer.md | Documents | Canonical document viewer work package |
| openspec/workpackages/phase1/WP-101-Phase-1-Module-Implementation-Roadmap.md | Governance / Delivery planning | Roadmap work package |
| openspec/workpackages/phase1/WP-102-Upload-Module.md | Documents | Upload work package |

## Reserved specifications that are not yet fully represented

The following modules require future specification placement:

- Schema Management
- Review Workflow
- Decision Engine
- Batch Processing
- Monitoring
- Analytics
- Administration
- Integrations expansion
- Security
- Notifications
- Platform services

## Known conflicts

1. S-003A is now normalized to a single canonical file, with phase 2 and phase 3 files renamed to remove the shared identifier from the filename.
2. WP-011 is now normalized so the review workbench and document viewer are separate files with distinct filenames.
3. Some work package and architecture documents overlap by subject area. This is acceptable only when one file is the canonical spec and the other is an implementation or validation artifact.
