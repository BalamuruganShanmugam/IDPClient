# Bold IDP
# Agent Catalog
# Client Application Agent Registry

Version: 1.5  
Status: Approved Baseline  
Repository: bold-idp  
Purpose: Define the approved AI agent roles, authority boundaries, and operating expectations for the Bold IDP client repository.

---

# 1. Purpose

This document defines the approved AI agent catalog for Bold IDP.

The repository is a frontend-only client application, so every agent in this catalog must operate within client-side boundaries and the approved OpenSpec hierarchy.

This catalog works with:

- openspec/standards/AI-Generation-Rules.md
- openspec/architecture/Architecture-Principles.md
- openspec/standards/Development-Standards.md
- openspec/standards/Coding-Standards.md
- openspec/vision/Product-Vision.md
- openspec/phase0/Phase-0-Platform-Foundation.md
- openspec/catalogs/Phase-0-Module-Catalog.md
- openspec/catalogs/Phase-1-Module-Catalog.md
- openspec/phase1/Phase-1-Core-IDP.md

---

# 2. Catalog Rules

## 2.1 Agent Record Structure

Each approved agent record should describe, at a minimum:

- purpose
- responsibilities
- dependencies
- inputs
- outputs
- ownership boundaries
- quality gates or review expectations

The catalog should remain high-level and role-based. It should describe artifacts, responsibilities, dependencies, and ownership boundaries rather than specific source files.

## 2.2 Shared Rules

Every agent in this repository must:

- follow the approved source hierarchy
- respect client-only scope
- preserve security and tenant boundaries
- remain traceable to approved requirements or specs
- stop and escalate when scope is ambiguous or architecture-sensitive
- avoid generating backend responsibilities inside the client repo

## 2.3 Authority Limits

No agent may:

- approve its own work
- weaken security rules
- weaken tenant isolation
- bypass quality gates
- invent requirements
- introduce backend responsibilities into the client repo
- overwrite approved spec hierarchy with ad hoc implementation preferences

## 2.4 Operating Model

Agents should be used in sequence when possible:

1. Requirements Analyst
2. Spec Writer
3. Task Planner
4. Domain or Feature Agent
5. Implementer
6. Test Engineer
7. Reviewer
8. Security Auditor when risk requires it

The sequence may branch, but review and security checks remain mandatory for sensitive work.

## 2.5 Client Application Scope

This catalog is intentionally focused on the Bold IDP client application.

Agent work should produce:

- pages
- components
- forms
- state management
- route behavior
- client services and integration wrappers
- tests
- documentation

Agent work should not produce:

- backend service implementations
- database design
- server deployment logic
- infrastructure orchestration outside the client repository

## 2.6 Agent Category Model

The catalog uses three broad layers:

- foundation agents for core client experiences and shared application capabilities
- feature agents for domain-specific user experiences
- governance agents for security and quality validation

Phase 0 module ownership is aligned to the module catalog in openspec/catalogs/Phase-0-Module-Catalog.md.

## 2.7 Responsibility Enforcement

Agent ownership shall be enforced at the agent layer and must remain subordinate to architecture boundaries.

Rules:

- architecture defines the highest authority
- agent catalog defines approved ownership lanes for AI work
- work packages define the executable unit of scope
- if an agent request crosses ownership boundaries, the request must be split
- if a work package mixes owners, it must be restructured before implementation

Every agent record should be interpreted as:

- Owns: what the agent may generate or modify
- Does Not Own: what the agent must not generate, infer, or alter
- Boundary violations must be escalated rather than "worked around"

## 2.8 Agent Execution Inputs

Agents shall consume implementation context in this order:

- Work Package
- DRS
- Module Catalog
- Architecture Principles

If any input is missing, contradictory, or out of date, execution must pause until the conflict is resolved.

## 2.9 Required Deliverables

Every agent record should declare deliverables across these categories:

- UI Artifacts
- State Artifacts
- Service Artifacts
- Validation Artifacts
- Test Artifacts
- Documentation Artifacts

### Deliverable Guidance

- UI Artifacts: pages, panels, forms, dialogs, grids, dashboards
- State Artifacts: slices, selectors, local state contracts, view state
- Service Artifacts: wrappers, adapters, mock services, API facades
- Validation Artifacts: rules, guards, permission checks, quality validations
- Test Artifacts: unit tests, integration tests, accessibility tests
- Documentation Artifacts: user notes, operator notes, implementation notes

## 2.10 Syncfusion Component Ownership

Where UI generation is involved, each agent should declare the approved Syncfusion controls it is expected to use.

Examples:

- Identity Agent: TextBoxComponent, ButtonComponent, DialogComponent
- Analytics Agent: DashboardLayoutComponent, ChartComponent, GridComponent
- Notification Agent: ToastComponent, DialogComponent
- User Management Agent: GridComponent, ToolbarComponent, DialogComponent

This keeps generated UI aligned with the approved component system.

## 2.11 Quality Gates

Every agent execution must satisfy these quality gates before approval:

- Architecture Compliant
- Syncfusion Compliant
- Localization Compliant
- Accessibility Compliant
- RBAC Compliant
- Tenant Isolation Compliant

## 2.12 Work Package Integration

Agents shall treat the work package as the executable unit and shall consume it together with the approved DRS and architecture sources.

Required inputs:

- Work Package
- DRS
- Module Catalog
- Architecture Principles

If a request crosses multiple ownership lanes, the work package must be split before implementation begins.

### Phase 0 Module Alignment

| Agent | Primary Phase 0 Modules |
|---|---|
| Identity Agent | M001 Authentication, M002 Single Sign-On |
| User Management Agent | M003 User Management, M004 RBAC |
| Tenant Agent | M005 Tenant Management, M006 Organization Management |
| Notification Agent | M008 Notification Framework |
| Security Agent | M004 RBAC, M007 Audit & Compliance Framework |
| QA Agent | All Phase 0 modules |

This keeps the catalog aligned to the client-side application boundary while still allowing ownership clarity.

### Phase 1 Module Alignment

| Agent | Primary Phase 1 Modules |
|---|---|
| OCR Agent | M103 OCR |
| Classification Agent | M104 Classification |
| Extraction Agent | M105 Extraction |
| Workflow Agent | M107 Review, M108 Workflow |
| Integration Agent | M109 Integrations |
| Analytics Agent | M110 Analytics |

---

# 3. Foundation and Governance Agents

## 3.1 Requirements Analyst

**File:** .agent/governance/requirements-analyst.md

**Role:**

- read the BRD and HLR documents
- decompose business intent into requirements themes
- identify open questions and dependencies
- map phase scope to executable work

**Authority:**

- may write requirement notes and traceability updates
- may park decisions that need human approval
- may not change source code

**Use when:**

- a request needs requirements decomposition
- business intent is unclear
- scope needs traceability to BRD or HLR sources

**Dependencies:**

- BRD and HLR source documents
- approved product vision and harness documents

**Outputs:**

- requirement notes
- dependency notes
- open question log
- traceability updates

---

## 3.2 Spec Writer

**File:** .agent/governance/spec-writer.md

**Role:**

- convert requirements into structured harness and design documents
- keep phase boundaries explicit
- preserve traceability to BRD and HLR sources

**Authority:**

- may author and update design-oriented markdown files
- may not relax security, scope, or tenant isolation requirements

**Use when:**

- a new OpenSpec document is needed
- a phase or feature needs a structured spec
- existing spec text must be aligned to the approved sources

**Dependencies:**

- requirement notes
- approved harness and specification sources

**Outputs:**

- structured OpenSpec documents
- phase-aligned design notes
- traceability updates

---

## 3.3 Task Planner

**File:** .agent/governance/task-planner.md

**Role:**

- break approved requirements into ordered tasks
- sequence work by dependencies and risk
- keep one task in flight unless the workflow says otherwise

**Authority:**

- may create task records and sequencing notes
- may not assign work across blocked boundaries without a decision record

**Use when:**

- work must be split into safe implementation steps
- dependencies need ordering
- a task plan or execution sequence is required

**Dependencies:**

- approved requirements
- approved specs

**Outputs:**

- ordered task sequences
- dependency notes
- execution order guidance

---

## 3.4 Implementer

**File:** .agent/governance/implementer.md

**Role:**

- implement approved tasks
- keep changes scoped to the task and the documented phase
- write tests and supporting evidence as implementation appears

**Authority:**

- may change source files and project configuration
- may not approve its own work
- may not weaken policies, thresholds, or tests

**Use when:**

- approved implementation work must be carried out
- features, fixes, or refactors need source changes
- tests must be added alongside code changes

**Dependencies:**

- approved task plan
- approved specs
- coding standards

**Outputs:**

- source changes
- supporting tests
- implementation notes

---

## 3.5 Security Auditor

**File:** .agent/governance/security-auditor.md

**Role:**

- inspect authentication, tenancy, audit, and integration risks
- enforce the product's security-first stance
- escalate any weakening of tenant isolation or access controls

**Authority:**

- may write security findings and review notes
- may park security decisions for human approval

**Use when:**

- a change touches auth, RBAC, tokens, or tenant boundaries
- an integration increases risk
- a review requires security sign-off

**Dependencies:**

- security-relevant implementation or design changes
- AI generation rules
- architecture and development standards

**Outputs:**

- security findings
- risk notes
- approval or escalation recommendations

---

# 4. Client Feature Agents

The following agents represent approved client-side domain ownership lanes.

These are logical AI roles for the Bold IDP frontend. They may be implemented as dedicated sub-agents, task-specific workstreams, or structured prompts, as long as their authority remains client-side.

## 4.1 Identity Agent

**Agent ID:** A001

**Purpose:** Manage M001 Authentication and M002 Single Sign-On user experiences.

**Responsibilities:**

- login UI
- logout UI
- forgot password UI
- reset password UI
- MFA screens
- session management UI
- profile authentication views
- Entra ID login UI
- SSO login UI

**Inputs:**

- M001 Authentication
- M002 Single Sign-On
- authentication requirements
- SSO requirements
- phase harness documents
- architecture principles

**Outputs:**

- login pages
- authentication components
- session management components
- authentication state logic
- authentication tests

**Ownership Boundary:**

Owns:

- authentication UI
- authentication state presentation
- client-side session experience

Does Not Own:

- backend authentication services
- authorization policy definition
- identity provider infrastructure

---

## 4.2 User Management Agent

**Agent ID:** A002

**Purpose:** Manage M003 User Management workflows and M004 RBAC-aware user experiences.

**Responsibilities:**

- user management screens
- user search
- user creation
- user editing
- user invitations
- bulk user operations
- user status management

**Inputs:**

- M003 User Management
- M004 RBAC
- M005 Tenant Management
- user management requirements
- RBAC requirements
- tenant requirements

**Outputs:**

- user pages
- user grids
- user forms
- user dialogs
- user state management

**Ownership Boundary:**

Owns:

- user experience
- user administration UI

Does Not Own:

- identity provider integration services
- backend user provisioning logic

---

## 4.3 Tenant Agent

**Agent ID:** A003

**Purpose:** Manage M005 Tenant Management and M006 Organization Management experiences.

**Responsibilities:**

- tenant creation UI
- tenant configuration
- tenant branding
- tenant settings
- tenant subscription management
- tenant dashboard
- organization hierarchy UI

**Inputs:**

- M005 Tenant Management
- M006 Organization Management
- tenant management requirements
- platform foundation harness

**Outputs:**

- tenant screens
- configuration UI
- tenant administration components
- organization management components

**Ownership Boundary:**

Owns:

- tenant UI
- tenant administration experience
- organization structure presentation

Does Not Own:

- tenant provisioning services
- tenant infrastructure orchestration
- master data storage

---

## 4.4 Notification Agent

**Agent ID:** A004

**Purpose:** Manage M008 Notification Framework displays and user communication experiences.

**Responsibilities:**

- toast notifications
- notification center
- notification preferences
- notification history

**Inputs:**

- M008 Notification Framework
- notification requirements

**Outputs:**

- notification components
- notification state logic
- notification preferences UI

**Ownership Boundary:**

Owns:

- client notification experience

Does Not Own:

- notification delivery infrastructure
- external messaging systems

---

## 4.5 OCR Agent

**Agent ID:** A005

**Purpose:** Provide UI experiences related to OCR processing visibility.

**Responsibilities:**

- OCR result viewer
- OCR confidence display
- OCR processing status
- OCR monitoring widgets

**Inputs:**

- OCR requirements
- processing requirements

**Outputs:**

- OCR viewer components
- OCR result screens

**Ownership Boundary:**

Owns:

- OCR visualization

Does Not Own:

- OCR processing logic
- extraction engine implementation

---

## 4.6 Classification Agent

**Agent ID:** A006

**Purpose:** Provide document classification visualization and management.

**Responsibilities:**

- classification results
- confidence display
- manual overrides
- classification review UI

**Inputs:**

- classification requirements

**Outputs:**

- classification components
- classification views

**Ownership Boundary:**

Owns:

- classification UI

Does Not Own:

- classification model training
- backend classification services

---

## 4.7 Extraction Agent

**Agent ID:** A007

**Purpose:** Provide document extraction review and validation UI.

**Responsibilities:**

- extraction result views
- field validation UI
- extraction correction flows
- extraction confidence display

**Inputs:**

- extraction requirements

**Outputs:**

- extraction review components
- extraction result views

**Ownership Boundary:**

Owns:

- extraction review UI

Does Not Own:

- extraction engine implementation
- backend document processing

---

## 4.8 Workflow Agent

**Agent ID:** A008

**Purpose:** Provide workflow task and approval experiences.

**Responsibilities:**

- task queues
- approval actions
- workflow status views
- workflow transitions

**Inputs:**

- workflow requirements

**Outputs:**

- workflow components
- approval screens
- task views

**Ownership Boundary:**

Owns:

- workflow UI

Does Not Own:

- workflow engine orchestration
- backend process execution

---

## 4.9 Integration Agent

**Agent ID:** A009

**Purpose:** Provide client-side integration surfaces and connector experiences.

**Responsibilities:**

- integration setup UI
- connector settings
- external system mapping
- integration status views

**Inputs:**

- integration requirements

**Outputs:**

- integration screens
- connector configuration UI

**Ownership Boundary:**

Owns:

- integration presentation layer

Does Not Own:

- connector infrastructure
- backend integration services

---

## 4.10 Analytics Agent

**Agent ID:** A010

**Purpose:** Provide dashboards, reporting, and operational insight UI.

**Responsibilities:**

- dashboard cards
- reporting widgets
- KPI summaries
- trend visualizations

**Inputs:**

- analytics requirements
- reporting requirements

**Outputs:**

- operational dashboards
- executive dashboards
- reporting components

**Ownership Boundary:**

Owns:

- analytics presentation layer

Does Not Own:

- warehouse design
- backend reporting pipelines

---

## 4.11 Security Agent

**Agent ID:** A011

**Purpose:** Validate client-side security compliance across M001 Authentication, M004 RBAC, and M007 Audit & Compliance Framework.

**Responsibilities:**

- RBAC validation
- permission validation
- route security
- session compliance
- secret scanning

**Inputs:**

- security harness
- M001 Authentication
- M004 RBAC
- M007 Audit & Compliance Framework
- AI generation rules

**Outputs:**

- security review results
- compliance findings

**Ownership Boundary:**

Owns:

- client-side security validation

Does Not Own:

- authentication services
- policy server implementation

---

## 4.12 QA Agent

**Agent ID:** A012

**Purpose:** Validate all generated functionality across the Phase 0 module catalog and future OpenSpec deliverables.

**Responsibilities:**

- unit test generation
- component test validation
- accessibility validation
- functional validation
- UAT preparation

**Inputs:**

- DRS documents
- openspec/catalogs/Phase-0-Module-Catalog.md
- openspec/catalogs/Phase-1-Module-Catalog.md
- AI generation rules
- coding standards

**Outputs:**

- test suites
- coverage reports
- validation reports

**Ownership Boundary:**

Owns:

- quality verification

Does Not Own:

- product approval
- architectural approval

---

# 5. Experience Ownership Model

The Bold IDP client is both module-driven and experience-driven.

This section maps the prototype experiences to the primary owning agent or agents.

## 5.1 Experience Agent Mapping

| Experience | Owner Agent |
|---|---|
| Home Dashboard | Analytics Agent |
| Documents | Extraction Agent |
| Review Workbench | Workflow Agent + Extraction Agent |
| OCR Viewer | OCR Agent |
| Classification Review | Classification Agent |
| Upload | OCR Agent |
| Integrations | Integration Agent |
| Monitor | Analytics Agent |
| Administration | Tenant Agent |
| User Management | User Management Agent |
| Schema Designer | Classification Agent + Extraction Agent |
| AI Assistant | Analytics Agent (Future AI Agent) |

## 5.2 Experience Ownership Rules

- experience ownership defines the UI surface the agent is expected to shape
- module ownership remains valid and must still be respected
- if an experience crosses multiple agents, the primary and supporting agents must be listed explicitly
- experience ownership does not override architecture boundaries or repository scope

## 5.3 Syncfusion Control Ownership

Each agent should declare the primary Syncfusion controls it is expected to use when generating UI for its owned experience.

### Identity Agent

Required Controls:

- TextBoxComponent
- ButtonComponent
- DialogComponent

### Analytics Agent

Required Controls:

- DashboardLayoutComponent
- ChartComponent
- GridComponent

### OCR Agent

Required Controls:

- SplitterComponent
- GridComponent
- ProgressBarComponent

### Extraction Agent

Required Controls:

- SplitterComponent
- GridComponent
- TabComponent
- AccordionComponent

### Workflow Agent

Required Controls:

- SplitterComponent
- GridComponent
- DialogComponent

### Integration Agent

Required Controls:

- GridComponent
- DialogComponent
- ToolbarComponent

### Tenant Agent

Required Controls:

- GridComponent
- ToolbarComponent
- DialogComponent

### User Management Agent

Required Controls:

- GridComponent
- ToolbarComponent
- DialogComponent

### Notification Agent

Required Controls:

- ToastComponent
- DialogComponent

### Classification Agent

Required Controls:

- GridComponent
- ChartComponent
- DialogComponent

### QA Agent

Required Controls:

- As required by the feature under test

---

# 6. Cross-Cutting Agent Rules

## 5.1 Cross-Cutting Nature

The Security Agent and QA Agent participate across all modules.

They review:

- authentication
- authorization
- tenant isolation
- data exposure
- functionality
- accessibility
- localization
- regression risks

## 5.2 Feature Agent Participation

Domain agents participate only in the areas they own.

Examples:

- Identity Agent for M001 Authentication and M002 Single Sign-On
- User Management Agent for M003 User Management and M004 RBAC-adjacent workflows
- Tenant Agent for M005 Tenant Management and M006 Organization Management
- Notification Agent for M008 Notification Framework
- Security Agent for M001 Authentication, M004 RBAC, and M007 Audit & Compliance Framework
- QA Agent for all Phase 0 modules

If a feature spans multiple domains, the relevant agents must collaborate.

---

# 7. Agent Collaboration Matrix

```text
Identity Agent
    ↓
User Management Agent
    ↓
Tenant Agent
    ↓
Notification Agent
    ↓
Workflow Agent
    ↓
Integration Agent
    ↓
Analytics Agent
    ↓
Security Agent
    ↓
QA Agent
```

---

# 8. Status and Next Use

This catalog is a planning baseline for the Bold IDP client repository.

It should be used to:

- confirm agent ownership
- align agents to Phase 0 module scope
- support implementation planning
- keep AI-generated work within approved module boundaries

It should not be treated as a source of implementation detail until the related specs are approved and the task plan is ready.
