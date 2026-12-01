# Bold IDP Implementation Roadmap

## Purpose

This document defines the delivery sequence for Bold IDP so implementation remains dependency-driven and phase-aligned.

## Roadmap principles

- foundation first
- dependency driven delivery
- separation of concerns
- progressive complexity
- enterprise readiness before expansion

## Roadmap sequence

| Phase | Objective | Primary modules |
|---|---|---|
| 0 | Governance and platform foundation | Governance, Authentication, SSO, User Management, RBAC, Tenant Management, Organization Management, Audit, Notification, Administration, Configuration |
| 1 | Core document operations | Documents, Upload, Repository |
| 2 | Processing lifecycle | Processing, OCR, Classification, Extraction, Status |
| 3 | Human review | Review, review queue, review workbench, approvals |
| 4 | Validation and decision support | Validation, Schema Management, Decision Engine |
| 5 | Workflow orchestration | Review Workflow, batch routing, lifecycle automation |
| 6 | Enterprise integration and insight | Integrations, Analytics, Monitoring |

## Dependency order

Authentication
↓
SSO
↓
RBAC
↓
User Management
↓
Tenant Management
↓
Organization Management
↓
Audit and Compliance
↓
Notification Framework
↓
Administration Portal
↓
Document Upload and Repository
↓
Processing lifecycle
↓
Review
↓
Validation and schema
↓
Decision and workflow
↓
Integrations
↓
Analytics and monitoring

## Current placement of known specs

- Product-Vision.md belongs before all implementation phases.
- Phase-0-Platform-Foundation.md maps to Phase 0.
- Phase-1-Core-IDP.md maps to Phase 1 and Phase 2 planning.
- S-003A family maps to the processing lifecycle phase.
- S-003R maps to the document operations phase.
- S-004R maps to the review phase.

## Roadmap validation rule

If a feature depends on a lower phase capability that is not yet specified, the work is blocked and must be parked in DECISIONS-REQUIRED.md.
