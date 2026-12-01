# Bold IDP
# Phase 0 Module Catalog
# Platform Foundation Module Registry

Version: 1.1  
Status: Approved Baseline  
Phase: Phase 0 – Platform Foundation  
Repository: bold-idp  
Purpose: Define the approved Phase 0 foundation modules for the Bold IDP client repository and establish ownership, scope, dependencies, priorities, deliverables, and acceptance criteria.

---

# 1. Purpose

This document defines the implementation-ready module catalog for Bold IDP Phase 0.

The repository is a frontend-only client application, so every module in this catalog must remain within client-side boundaries and align with the approved OpenSpec hierarchy.

The Phase 0 foundation provides the platform capabilities required for enterprise identity management experiences:

- Identity and Security
- Multi-Tenant Management
- Governance and Compliance
- Administration
- Platform Operations

All future Bold IDP functionality depends on these modules.

This catalog works with:

- openspec/architecture/Architecture-Principles.md
- openspec/standards/Development-Standards.md
- openspec/standards/Coding-Standards.md
- openspec/standards/AI-Generation-Rules.md
- openspec/agents/Agent-Catalog.md
- openspec/vision/Product-Vision.md
- openspec/phase0/Phase-0-Platform-Foundation.md

---

# 2. Module Classification

## 2.1 Critical Foundation Modules

These modules are mandatory before any later IDP capability is released.

```text
M001 Authentication
M002 Single Sign-On (SSO)
M003 User Management
M004 Role-Based Access Control (RBAC)
M005 Tenant Management
```

## 2.2 Core Governance Modules

```text
M006 Organization Management
M007 Audit & Compliance Framework
M008 Notification Framework
```

## 2.3 Platform Administration Modules

```text
M009 Administration Portal
M010 Configuration Center
```

---

# 3. Dependency Overview

```text
Authentication
        ↓
Single Sign-On
        ↓
RBAC
        ↓
User Management
        ↓
Tenant Management
        ↓
Organization Management
        ↓
Audit Framework
        ↓
Notification Framework
        ↓
Administration Portal
        ↓
Configuration Center
```

The sequence above is the preferred implementation order unless a documented dependency decision changes it.

---

# 4. Phase 0 Module Catalog

## M001 – Authentication

**Module Name:** Authentication  
**Priority:** P0  
**Assigned Agents:** Identity Agent, Security Agent, QA Agent

### Module Purpose

Provide secure access to the Bold IDP client platform.

### Business Value

- secure platform access
- user identity verification
- enterprise onboarding readiness

### Core Capabilities

#### User Access

- Login
- Logout
- Forgot Password
- Reset Password

#### Security

- MFA support
- session management
- account lockout
- password policies

#### Session Controls

- session expiry
- session validation
- force logout

### Dependencies

- none as a functional predecessor
- identity provider integration contract
- approved routing and guard behavior
- security and session standards

### Deliverables

#### UI Artifacts

- login experience
- password recovery experience
- session management experience

#### State Artifacts

- authentication state
- session state

#### Validation Artifacts

- authentication rules

#### Documentation

- user login guide

#### Testing

- authentication test suite

### Acceptance Criteria

- user authentication is operational
- password policies are enforced
- session management is operational
- MFA support is available
- account lockout is operational

### Ownership Boundaries

- owns client-side authentication experience only
- does not own identity provider implementation
- does not own token issuance or backend auth services

---

## M002 – Single Sign-On (SSO)

**Module Name:** Single Sign-On (SSO)  
**Priority:** P0  
**Assigned Agents:** Identity Agent, Security Agent, QA Agent

### Module Purpose

Enable enterprise identity provider integration for the client application.

### Business Value

- enterprise onboarding
- reduced password management
- corporate identity integration

### Supported Providers

#### Phase 0

- Microsoft Entra ID
- OpenID Connect
- OAuth 2.0
- SAML 2.0

### Deliverables

#### UI Artifacts

- SSO login experience
- identity provider configuration experience

#### Documentation

- SSO configuration guide

#### Testing

- SSO integration tests

### Dependencies

- M001 Authentication
- identity provider configuration
- route and callback contract

### Acceptance Criteria

- SSO login is successful
- role mapping is operational
- tenant-aware authentication is supported

### Ownership Boundaries

- owns client-side SSO orchestration only
- does not own federation server configuration
- does not implement identity provider internals

---

## M003 – User Management

**Module Name:** User Management  
**Priority:** P0  
**Assigned Agents:** User Management Agent, Identity Agent, Security Agent, QA Agent

### Module Purpose

Manage platform users throughout their lifecycle.

### Business Value

- user onboarding
- administration efficiency
- access governance

### Core Capabilities

#### User Administration

- create user
- edit user
- disable user
- delete user

#### Lifecycle

- invite user
- activate user
- suspend user
- unlock user

#### Bulk Operations

- bulk import
- bulk activation
- bulk deactivation

### Deliverables

#### UI Artifacts

- user list experience
- user editor experience
- user invitation experience

#### State Artifacts

- user state
- user search state

#### Documentation

- user administration guide

#### Testing

- user management test suite

### Dependencies

- M001 Authentication
- M004 RBAC
- tenant and organization context
- data access contracts for user operations

### Acceptance Criteria

- user CRUD is operational
- invitation workflow is operational
- user search is operational
- bulk operations are operational

### Ownership Boundaries

- owns user administration UX only
- does not own directory or account store implementation
- does not bypass tenant-scoped access rules

---

## M004 – Role-Based Access Control (RBAC)

**Module Name:** Role-Based Access Control (RBAC)  
**Priority:** P0  
**Assigned Agents:** Security Agent, Identity Agent, QA Agent

### Module Purpose

Control access using configurable permissions.

### Business Value

- security
- governance
- compliance

### Core Capabilities

#### Roles

- create role
- edit role
- disable role

#### Permissions

- module permissions
- page permissions
- action permissions

### Default Roles

- Platform Admin
- Tenant Admin
- Processor
- Reviewer
- Approver
- Auditor
- Viewer

### Deliverables

#### UI Artifacts

- role management experience
- permission assignment experience

#### Documentation

- RBAC administration guide

#### Testing

- authorization tests

### Dependencies

- M001 Authentication
- user context
- routing framework

### Acceptance Criteria

- roles are manageable
- permissions are enforceable
- unauthorized access is prevented

### Ownership Boundaries

- owns client-side access enforcement presentation only
- does not own authorization policy storage
- does not replace server-side authorization controls

---

## M005 – Tenant Management

**Module Name:** Tenant Management  
**Priority:** P0  
**Assigned Agents:** Tenant Agent, Security Agent, QA Agent

### Module Purpose

Support multi-tenant SaaS operation.

### Business Value

- customer onboarding
- customer isolation
- SaaS scalability

### Core Capabilities

#### Tenant Lifecycle

- create tenant
- activate tenant
- suspend tenant
- archive tenant

#### Tenant Configuration

- branding
- domain
- time zone
- locale

#### Resource Management

- user quotas
- storage quotas

### Deliverables

#### UI Artifacts

- tenant dashboard
- tenant settings

#### State Artifacts

- tenant context

#### Documentation

- tenant administration guide

#### Testing

- tenant management tests

### Dependencies

- M001 Authentication
- M004 RBAC

### Acceptance Criteria

- tenant provisioning is operational
- tenant isolation is operational
- tenant branding is operational

### Ownership Boundaries

- owns client-side tenant context behavior only
- does not own tenant provisioning backend logic
- does not mix data across tenant boundaries

---

## M006 – Organization Management

**Module Name:** Organization Management  
**Priority:** P0  
**Assigned Agents:** Tenant Agent, User Management Agent, QA Agent

### Module Purpose

Represent customer organizational hierarchies.

### Business Value

- workflow routing
- department management
- reporting structures

### Core Capabilities

- business units
- departments
- teams
- approval hierarchies

### Deliverables

#### UI Artifacts

- organization structure experience

#### Documentation

- organization administration guide

### Dependencies

- M005 Tenant Management

### Acceptance Criteria

- department management is operational
- organizational hierarchy is operational

### Ownership Boundaries

- owns organization administration UX only
- does not own directory backend or master data storage
- does not expose cross-tenant administrative access

---

## M007 – Audit & Compliance Framework

**Module Name:** Audit & Compliance Framework  
**Priority:** P0  
**Assigned Agents:** Security Agent, QA Agent

### Module Purpose

Track critical platform activities and support compliance review.

### Business Value

- compliance
- governance
- security

### Core Capabilities

#### Audit Events

- authentication
- user changes
- role changes
- tenant changes
- configuration changes

#### Reporting

- audit search
- audit export
- audit filtering

### Deliverables

#### UI Artifacts

- audit viewer
- audit search experience

#### Reporting Artifacts

- audit reports

### Acceptance Criteria

- audit events are captured
- audit search is operational
- audit export is operational

### Dependencies

- RBAC module
- user and tenant context
- audit data access contract

### Ownership Boundaries

- owns audit visibility in the client only
- does not create or persist authoritative audit records
- does not weaken compliance or retention rules

---

## M008 – Notification Framework

**Module Name:** Notification Framework  
**Priority:** P0  
**Assigned Agents:** Notification Agent, QA Agent

### Module Purpose

Provide centralized user notifications.

### Business Value

- user awareness
- workflow visibility
- operational alerts

### Channels

#### Phase 0

- in-app
- email integration surface

### Core Capabilities

- user invitations
- password resets
- account alerts
- administrative notifications

### Deliverables

#### UI Artifacts

- notification center
- notification preferences

#### Documentation

- notification guide

### Acceptance Criteria

- notifications are delivered
- user preferences are supported

### Dependencies

- notification service contracts
- UI state and workflow events
- client form and workflow outcomes

### Ownership Boundaries

- owns client-side notification presentation only
- does not own messaging infrastructure
- does not implement push or email delivery services

---

## M009 – Administration Portal

**Module Name:** Administration Portal  
**Priority:** P0  
**Assigned Agents:** Tenant Agent, Analytics Agent, QA Agent

### Module Purpose

Provide centralized administration capabilities.

### Business Value

- platform visibility
- operational control

### Core Capabilities

- user administration
- tenant administration
- security monitoring
- system overview

### Deliverables

#### UI Artifacts

- admin dashboard
- admin workspace

### Dependencies

- all Phase 0 modules

### Acceptance Criteria

- administration dashboard is operational
- monitoring is operational

### Ownership Boundaries

- owns client admin UX aggregation only
- does not bypass module-level access control
- does not introduce unapproved administrative capabilities

---

## M010 – Configuration Center

**Module Name:** Configuration Center  
**Priority:** P0  
**Assigned Agents:** Tenant Agent, Notification Agent, QA Agent

### Module Purpose

Provide centralized configuration management.

### Business Value

- governance
- standardization
- consistency

### Core Capabilities

#### Global Configuration

- branding
- localization
- time zones

#### Security Configuration

- password policies
- MFA policies
- session policies

#### Tenant Configuration

- preferences
- feature enablement

### Deliverables

#### UI Artifacts

- configuration center
- settings management experience

#### Documentation

- configuration guide

### Acceptance Criteria

- global settings are operational
- tenant settings are operational
- security settings are operational

### Dependencies

- all Phase 0 foundation modules

### Ownership Boundaries

- owns configuration UX only
- does not define backend config storage or propagation
- does not expose unsafe runtime toggles outside approved scope

---

# 5. Cross-Module Standards

All Phase 0 modules must:

- use shared layout, navigation, and state conventions
- support consistent error handling and loading states
- keep forms accessible and validated
- avoid duplicated business rules when a shared module can own them
- remain testable with unit, integration, and UI-level coverage
- align with enterprise security, privacy, and accessibility expectations

---

# 6. Phase 0 Release Completion Criteria

Phase 0 is considered complete when:

- Authentication is operational
- SSO is operational
- User Management is operational
- RBAC is operational
- Tenant Management is operational
- Organization Management is operational
- Audit & Compliance Framework is operational
- Notification Framework is operational
- Administration Portal is operational
- Configuration Center is operational
- security review is completed
- QA validation is completed
- UAT is completed

---

# 7. Deliverables Produced From Phase 0

This module catalog drives:

- Phase 0 DRS documents
- UI architecture specification
- security architecture
- API contract design for client integrations
- implementation planning
- agent task decomposition
- development backlog
- test planning
- release planning

---

# 8. Next Document Sequence

The next document to create is:

```text
openspec/
└── Phase-1-Module-Catalog.md
```

Followed by phase-specific design documents such as:

```text
DRS/
├── Authentication-DRS.md
├── SSO-DRS.md
├── User-Management-DRS.md
├── RBAC-DRS.md
└── Tenant-Management-DRS.md
```

These will become direct implementation inputs for the Identity Agent, User Management Agent, Tenant Agent, Security Agent, and QA Agent.
