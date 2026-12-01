# Bold IDP Module Ownership

## Purpose

This document defines the module ownership boundaries for Bold IDP.

It is authoritative for routing features to the correct module and preventing duplicate responsibilities.

## Ownership rules

1. A feature may belong to only one module.
2. Modules may consume data from other modules but may not own another module’s business logic.
3. If ownership is unclear, consult ARCHITECTURE-INDEX.md, then SPECIFICATION-OWNERSHIP.md.

## Module ownership matrix

| Module | Owns | Does not own |
|---|---|---|
| Governance / Harness | ownership rules, routing rules, readiness reports, validators, roadmap controls | feature implementation, UI pages, business processing |
| Authentication / Identity | login, logout, session recovery, authentication UI, identity orchestration | token service internals, server-side auth logic |
| SSO | enterprise sign-in flows, provider selection, callback orchestration | federation server configuration |
| User Management | user lifecycle UI, invite/update/disable, bulk actions | identity store implementation |
| RBAC | role and permission UX, access checks, access matrix views | policy enforcement engine on the server |
| Tenant Management | tenant lifecycle, tenant context, tenant branding, tenant settings | multi-tenant database architecture |
| Organization Management | org hierarchy, teams, business units, assignment views | workflow engine internals |
| Audit & Compliance | audit trail presentation, filters, exports, retention views | immutable storage implementation |
| Notification Framework | notification templates, in-app notification UX, delivery preferences | transport or email provider implementation |
| Administration Portal | admin shell, admin navigation, platform operations views | business processing screens |
| Configuration Center | tenant and platform settings, feature flags, defaults | runtime environment provisioning |
| Documents | upload, repository, search, filtering, navigation, export, document metadata visibility | review actions, validation rule ownership, backend document persistence |
| Processing | OCR, classification, extraction, status, processing lifecycle display | repository ownership, review approval, extraction engine internals |
| Review | queue management, workbench, approvals, rejections, review history | repository discovery, upload intake, processing status lifecycle |
| Validation | validation rules, validation results, field-level checks, error presentation | review queue ownership, extraction engine internals |
| Schema Management | schema definitions, schema versioning, schema selection UX | document storage, review decisions |
| Review Workflow | reviewer assignment, queue routing, approval flow orchestration | repository search, extraction logic |
| Decision Engine | auto-approval logic, confidence thresholds, routing decisions | human review UI, repository discovery |
| Integrations | connector configuration, integration status, export targets | core upload or review screens |
| Analytics / Monitoring | dashboard KPIs, trends, throughput, operational visibility | transactional business workflows |
| Platform Shell / Navigation | app shell, global navigation, route layout, protected routing | domain-specific business logic |

## Module boundary notes

- Repository and Review must remain separate.
- Processing may surface status into Repository and Review, but does not own those experiences.
- Validation may inform Review, but does not own approval logic.
- Governance owns routing and control-plane validation, not feature UI.
