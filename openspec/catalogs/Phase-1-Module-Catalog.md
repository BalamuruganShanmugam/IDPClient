# Bold IDP
# Phase 1 Module Catalog
# Core IDP Module Registry

Version: 1.0  
Status: Approved Baseline  
Phase: Phase 1 – Core IDP  
Repository: bold-idp  
Purpose: Define the approved Phase 1 Core IDP modules and establish module boundaries, dependencies, ownership, priorities, outputs, acceptance outcomes, and implementation boundaries for the first production-ready release.

---

# 1. Document Purpose

This document defines the implementation-ready module catalog for Bold IDP Phase 1.

The Phase 1 Module Catalog is the bridge between the Phase 1 HLR and detailed implementation artifacts.

Flow:

```text
Plain Text
Phase 1 HLR
↓
Phase 1 Module Catalog
↓
Phase 1 DRS
↓
Agent Work Packages
↓
AI Code Generation
```

Unlike the HLR, the module catalog focuses on module decomposition, ownership, deliverables, dependencies, and implementation boundaries rather than detailed workflows.

This catalog is client-side only and must remain aligned to the approved OpenSpec hierarchy.

The reference UI uses a smaller set of visible product surfaces than the full Phase 1 capability map. To keep UI implementation and module planning aligned, the application shell is organized around the following reference surfaces and submodules:

| UI Module | Primary Reference Surfaces | Submodules / Panels | Typical Screen Entries |
|---|---|---|---|
| Dashboard | Home dashboard | hero header, KPI cards, upload drop zone, AI insights, pipeline tracker, attention list | Home Dashboard |
| Documents | Intake and repository | upload form, file drop zone, repository table, document detail view, search and filter bar | Upload, Repository |
| Processing | Document understanding | OCR viewer, classification viewer, extraction viewer, processing status rail | OCR Viewer, Classification, Extraction Viewer, Processing Status |
| Review | Human-in-the-loop workbench | review queue, document canvas, extracted data panel, correction actions, approval actions | Review Queue, Review Workbench |
| Connect | External system setup | connector cards, configuration forms, sync status summaries | Integrations |
| Operate | Operational visibility | monitor cards, exception summaries, trend widgets, queue health | Monitor, Analytics |
| Administration | Tenant administration shell | users tab, schemas tab, AI and LLM tab, roles tab, subscription and usage tab, security log tab, IP restriction tab, data retention tab | Administration, User Management, Tenant Management, Security and Audit, Settings |
| Auth | Access and recovery | login surface, session expired surface | Login, Session Expired |

This catalog works with:

- openspec/architecture/Architecture-Principles.md
- openspec/architecture/Api-Integration-Map.md
- openspec/standards/Development-Standards.md
- openspec/standards/Coding-Standards.md
- openspec/standards/AI-Generation-Rules.md
- openspec/agents/Agent-Catalog.md
- openspec/catalogs/Phase-0-Module-Catalog.md
- openspec/phase1/Phase-1-Core-IDP.md

---

# 2. Phase 1 Scope

Phase 1 delivers the first production-ready Intelligent Document Processing platform.

The release supports:

- Document Intake
- OCR
- Classification
- Extraction
- Validation
- Review
- Workflow
- Integrations
- Analytics

The Phase 1 scope is the first end-to-end document processing experience and must maintain strict client-side boundaries for the Bold IDP repository.

---

# 3. Module Dependency Map

```text
Document Ingestion
↓
Document Repository
↓
OCR Framework
↓
Classification Engine
↓
Extraction Engine
↓
Validation Engine
↓
Human Review Workbench
↓
Workflow Engine
↓
Enterprise Integrations
↓
Analytics & Reporting
```

This dependency map is the preferred orchestration and planning sequence for Phase 1 module decomposition.

---

# 4. Required Module Fields

Every module in this catalog includes the following sections:

- Module Name
- Priority
- Assigned Agent
- Purpose
- Business Value
- Responsibilities
- Dependencies
- Inputs
- Outputs
- Required Artifacts
- Acceptance Outcomes
- Ownership Boundaries
- Traceability
- Next Specification

---

# 5. Phase 1 Module Catalog

## M101 – Document Ingestion

**Module Name:** Document Ingestion  
**Priority:** P0  
**Assigned Agent:** Ingestion Agent

### Purpose

Provide document intake capabilities from supported sources.

### Business Value

- standardized entry point for document processing
- controlled document intake
- early validation of document readiness

### Responsibilities

- document upload
- batch upload
- connector-based intake surfaces (see `docs/integrations/`); email intake pending decision INT-D01
- intake status presentation

### Dependencies

- Authentication
- Tenant Context
- RBAC
- file source and upload contracts
- upload validation rules
- API integration map for client-to-server routes

### Inputs

- document sources
- metadata
- file upload requests
- intake requests

### Outputs

- document intake requests
- processing queue requests
- repository storage requests

### Required Artifacts

#### UI Artifacts

- upload experience
- batch upload experience
- upload monitoring experience

#### State Artifacts

- upload state
- intake state

#### Validation Artifacts

- file validation rules

#### Documentation Artifacts

- upload user guide

#### Testing Artifacts

- upload validation tests

### Acceptance Outcomes

- upload is supported
- batch upload is supported
- file validation is supported
- metadata is captured

### Ownership Boundaries

Owns:

- document intake UX
- upload and intake state presentation

Does Not Own:

- OCR processing
- repository storage implementation
- backend intake services

### Traceability

- Phase 1 HLR document intake requirements
- Phase 1 DRS for document intake
- AI generation rules for intake flows

### Next Specification

- Document-Ingestion-DRS.md

---

## M102 – Document Repository

**Module Name:** Document Repository  
**Priority:** P0  
**Assigned Agent:** Ingestion Agent

### Purpose

Provide the storage, lookup, and history experience for document assets in the client application.

### Business Value

- document visibility
- historical traceability
- user access to document records

### Responsibilities

- storage experience
- document search
- document history presentation
- versioning views
- archive visibility

### Dependencies

- Document Ingestion
- Authentication
- Tenant Context
- RBAC
- document metadata and history contracts

### Inputs

- repository requests
- document metadata
- version history
- archive states

### Outputs

- document list and detail views
- repository search results
- version history records in UI

### Required Artifacts

#### UI Artifacts

- repository dashboard
- document detail view
- search and filter experience

#### State Artifacts

- repository state
- search state
- document history state

#### Validation Artifacts

- repository access rules

#### Documentation Artifacts

- repository user guide

#### Testing Artifacts

- repository navigation and search tests

### Acceptance Outcomes

- document search is supported
- history is visible
- versioning is visible
- archive visibility is supported

### Ownership Boundaries

Owns:

- document repository UX
- document history presentation

Does Not Own:

- storage engine implementation
- archive backend services
- document retention policies

### Traceability

- Phase 1 HLR repository management requirements
- Phase 1 DRS for repository experience
- AI generation rules for repository views

### Next Specification

- Document-Repository-DRS.md

---

## M103 – OCR Framework

**Module Name:** OCR Framework  
**Priority:** P0  
**Assigned Agent:** OCR Agent

### Purpose

Provide OCR visibility and monitoring for extracted text processing.

### Business Value

- visibility into OCR processing
- confidence-based review support
- operational readiness for downstream extraction

### Responsibilities

- OCR status presentation
- OCR confidence visualization
- OCR monitoring views
- OCR error visibility

### Dependencies

- Document Ingestion
- Document Repository
- Authentication
- Tenant Context
- OCR service contracts

### Inputs

- OCR job state
- OCR result metadata
- confidence values
- error states

### Outputs

- OCR status views
- confidence indicators
- monitoring summaries

### Required Artifacts

#### UI Artifacts

- OCR status panel
- OCR monitoring experience
- OCR confidence display

#### State Artifacts

- OCR state
- OCR result state

#### Validation Artifacts

- OCR display rules

#### Documentation Artifacts

- OCR user guide

#### Testing Artifacts

- OCR visibility tests

### Acceptance Outcomes

- OCR status is visible
- OCR confidence is visible
- OCR monitoring is supported

### Ownership Boundaries

Owns:

- OCR visualization
- OCR operational status presentation

Does Not Own:

- OCR engine implementation
- OCR model training
- backend processing orchestration

### Traceability

- Phase 1 HLR OCR requirements
- Phase 1 DRS for OCR
- AI generation rules for OCR status presentation

### Next Specification

- OCR-DRS.md

---

## M104 – Classification Engine

**Module Name:** Classification Engine  
**Priority:** P0  
**Assigned Agent:** Classification Agent

### Purpose

Provide classification result presentation and classification control surfaces.

### Business Value

- document type identification
- routing support
- confidence-driven exception handling

### Responsibilities

- classification result display
- classification confidence display
- classification override support
- classification review visibility

### Dependencies

- OCR Framework
- Document Repository
- Authentication
- Tenant Context
- classification service contracts

### Inputs

- OCR output
- document metadata
- classification score data
- override requests

### Outputs

- classification results UI
- classification confidence UI
- override actions and review state

### Required Artifacts

#### UI Artifacts

- classification results view
- classification override experience
- classification confidence display

#### State Artifacts

- classification state
- override state

#### Validation Artifacts

- classification display rules

#### Documentation Artifacts

- classification guide

#### Testing Artifacts

- classification test suite

### Acceptance Outcomes

- classification results are visible
- classification confidence is visible
- classification override is supported

### Ownership Boundaries

Owns:

- classification UI
- classification override presentation

Does Not Own:

- classification model implementation
- backend classification pipeline

### Traceability

- Phase 1 HLR classification requirements
- Phase 1 DRS for classification
- AI generation rules for classification flows

### Next Specification

- Classification-DRS.md

---

## M105 – Extraction Engine

**Module Name:** Extraction Engine  
**Priority:** P0  
**Assigned Agent:** Extraction Agent

### Purpose

Provide extracted field review and field confidence visibility.

### Business Value

- data capture from document content
- field-level confidence assessment
- downstream business process readiness

### Responsibilities

- invoice field presentation
- PO field presentation
- receipt field presentation
- table extraction display
- field confidence display

### Dependencies

- Classification Engine
- OCR Framework
- Document Repository
- Authentication
- Tenant Context
- extraction service contracts

### Inputs

- extracted fields
- confidence values
- table structures
- document context

### Outputs

- extraction results UI
- field confidence UI
- review-ready extraction state

### Required Artifacts

#### UI Artifacts

- extraction results view
- field detail view
- confidence overlay experience

#### State Artifacts

- extraction state
- field state

#### Validation Artifacts

- extraction display rules

#### Documentation Artifacts

- extraction guide

#### Testing Artifacts

- extraction validation tests

### Acceptance Outcomes

- invoice fields are visible
- PO fields are visible
- receipt fields are visible
- table extraction is visible
- field confidence is visible

### Ownership Boundaries

Owns:

- extraction review UI
- extraction confidence presentation

Does Not Own:

- extraction engine implementation
- backend field recognition logic

### Traceability

- Phase 1 HLR extraction requirements
- Phase 1 DRS for extraction
- AI generation rules for extraction review

### Next Specification

- Extraction-DRS.md

---

## M106 – Validation Engine

**Module Name:** Validation Engine  
**Priority:** P0  
**Assigned Agent:** Extraction Agent, Security Agent

### Purpose

Provide validation feedback, rule violation visibility, and correction guidance.

### Business Value

- rule enforcement visibility
- correction readiness
- reduction of processing errors

### Responsibilities

- business rule violation display
- validation feedback display
- validation error presentation
- correction requirement visibility

### Dependencies

- Extraction Engine
- Human Review Workbench
- Authentication
- Tenant Context
- validation rule contracts

### Inputs

- extracted field values
- validation rules
- rule violations
- correction instructions

### Outputs

- validation feedback
- validation errors
- correction requirements

### Required Artifacts

#### UI Artifacts

- validation panel
- rule violation list
- correction guidance view

#### State Artifacts

- validation state
- error state

#### Validation Artifacts

- business validation rules

#### Documentation Artifacts

- validation guide

#### Testing Artifacts

- validation rule tests

### Acceptance Outcomes

- business rule violations are visible
- validation feedback is visible
- validation errors are visible
- correction requirements are visible

### Ownership Boundaries

Owns:

- validation UI
- validation result presentation

Does Not Own:

- validation rule engine implementation
- business policy authoring

### Traceability

- Phase 1 HLR validation requirements
- Phase 1 DRS for validation
- AI generation rules for validation behavior

### Next Specification

- Validation-DRS.md

---

## M107 – Human Review Workbench

**Module Name:** Human Review Workbench  
**Priority:** P0  
**Assigned Agent:** Workflow Agent, Extraction Agent

### Purpose

Provide the operational workspace for review queue handling, exception resolution, field correction, and approval submission.

### Business Value

- human-in-the-loop correction
- exception handling
- approval readiness

### Responsibilities

- review queue display
- exception queue display
- document viewer presentation
- extracted data editing
- field correction workflows
- approval submission coordination

### Dependencies

- Validation Engine
- Extraction Engine
- Workflow Engine
- Authentication
- Tenant Context
- RBAC

### Inputs

- review tasks
- exception tasks
- document content
- extracted field data
- approval requests

### Outputs

- reviewed documents
- corrected fields
- approval submissions
- review completion status

### Required Artifacts

#### UI Artifacts

- review queue
- exception queue
- document viewer
- correction workspace
- approval submission experience

#### State Artifacts

- review state
- exception state
- editing state

#### Validation Artifacts

- review action rules

#### Documentation Artifacts

- review workbench user guide

#### Testing Artifacts

- review queue tests
- correction workflow tests

### Acceptance Outcomes

- review queue is supported
- exception queue is supported
- extracted data editing is supported
- field corrections are supported
- approval submission is supported

### Ownership Boundaries

Owns:

- human review UX
- correction and approval presentation

Does Not Own:

- workflow engine execution
- backend approval routing
- content extraction logic

### Traceability

- Phase 1 HLR review requirements
- Phase 1 DRS for human review
- AI generation rules for review and correction flows

### Next Specification

- Human-Review-DRS.md

---

## M108 – Workflow Engine

**Module Name:** Workflow Engine  
**Priority:** P0  
**Assigned Agent:** Workflow Agent

### Purpose

Provide workflow orchestration surfaces for approval flows, task queues, escalation, SLA monitoring, and workflow dashboards.

### Business Value

- process control
- operational transparency
- SLA tracking

### Responsibilities

- approval flow presentation
- task queue presentation
- escalation presentation
- SLA tracking views
- workflow dashboard support

### Dependencies

- Human Review Workbench
- Authentication
- Tenant Context
- RBAC
- workflow service contracts

### Inputs

- workflow tasks
- escalation signals
- SLA data
- approval states

### Outputs

- workflow task views
- escalation views
- SLA dashboards
- workflow status records in UI

### Required Artifacts

#### UI Artifacts

- workflow dashboard
- task queue view
- escalation view
- SLA tracking view

#### State Artifacts

- workflow state
- queue state
- SLA state

#### Validation Artifacts

- workflow transition rules

#### Documentation Artifacts

- workflow guide

#### Testing Artifacts

- workflow queue tests
- escalation tests

### Acceptance Outcomes

- approval flows are supported
- task queues are supported
- escalation is supported
- SLA tracking is supported
- workflow dashboard is supported

### Ownership Boundaries

Owns:

- workflow UI
- task and approval presentation

Does Not Own:

- workflow engine implementation
- backend process execution

### Traceability

- Phase 1 HLR workflow requirements
- Phase 1 DRS for workflow orchestration
- AI generation rules for workflow UX

### Next Specification

- Workflow-DRS.md

---

## M109 – Enterprise Integrations

**Module Name:** Enterprise Integrations  
**Priority:** P0  
**Assigned Agent:** Integration Agent

### Purpose

Provide client-side connector configuration, mapping configuration, and status monitoring for enterprise integrations.

Authoritative specifications: `docs/integrations/README.md` (requirements, API contract, connector schemas) and client packages CLIENTPKG-012 to CLIENTPKG-016 in `docs/work-packages/`. This module owns the Integrations UI (Sources, Destinations, API clients, Environment variables) and the public mobile upload page; the server owns connector execution.

### Business Value

- enterprise connectivity
- automated data exchange
- operational visibility for external systems

### Responsibilities

- connector configuration
- mapping configuration
- integration status monitoring
- integration setup visibility
- external system selection

### Dependencies

- Authentication
- Tenant Context
- RBAC
- workflow outputs where relevant
- integration service contracts

### Inputs

- connector definitions
- mapping definitions
- integration status events
- external system metadata

### Outputs

- connector configuration
- mapping configuration
- integration status views
- monitored integration states

### Required Artifacts

#### UI Artifacts

- connector management view
- mapping configuration view
- integration status dashboard

#### State Artifacts

- connector state
- mapping state
- integration status state

#### Validation Artifacts

- connector validation rules

#### Documentation Artifacts

- integration setup guide

#### Testing Artifacts

- integration configuration tests

### Acceptance Outcomes

- connector configuration is supported
- mapping configuration is supported
- status monitoring is supported

### Ownership Boundaries

Owns:

- integration configuration UX
- integration monitoring presentation

Does Not Own:

- connector infrastructure
- backend integration execution services

### Traceability

- Phase 1 HLR integration requirements
- Phase 1 DRS for integrations
- AI generation rules for integration configuration

### Next Specification

- Integrations-DRS.md

---

## M110 – Analytics & Reporting

**Module Name:** Analytics & Reporting  
**Priority:** P0  
**Assigned Agent:** Analytics Agent

### Purpose

Provide operational, business, and executive analytics views for the Phase 1 release.

### Business Value

- operational visibility
- process performance insight
- executive decision support

### Responsibilities

- document throughput visualization
- queue status visualization
- failure trend reporting
- STP tracking
- accuracy reporting
- processing time reporting
- adoption reporting
- ROI metrics presentation

### Dependencies

- Document Ingestion
- Document Repository
- OCR Framework
- Classification Engine
- Extraction Engine
- Validation Engine
- Workflow Engine
- Authentication
- Tenant Context
- analytics service contracts

### Inputs

- operational metrics
- business metrics
- executive metrics
- reporting requests

### Outputs

- dashboards
- reporting cards
- trend charts
- KPI summaries

### Required Artifacts

#### UI Artifacts

- operational dashboards
- business dashboards
- executive dashboards
- reporting widgets

#### State Artifacts

- analytics state
- reporting state

#### Validation Artifacts

- reporting calculation rules

#### Documentation Artifacts

- analytics guide

#### Testing Artifacts

- analytics verification tests

### Acceptance Outcomes

- documents processed are visible
- queue status is visible
- failures are visible
- STP metrics are visible
- accuracy metrics are visible
- processing time metrics are visible
- adoption metrics are visible
- ROI metrics are visible

### Ownership Boundaries

Owns:

- analytics presentation layer
- reporting UX

Does Not Own:

- warehouse design
- backend reporting pipelines
- metric source-of-truth persistence

### Traceability

- Phase 1 HLR analytics requirements
- Phase 1 DRS for analytics and reporting
- AI generation rules for reporting and dashboard UX

### Next Specification

- Analytics-DRS.md

---

# 6. Cross-Module Standards

Every Phase 1 module must:

- support RBAC
- support tenant context
- support localization
- support accessibility
- support audit visibility
- support error handling
- support loading states
- remain testable through unit, integration, and UI coverage
- stay within client-side repository boundaries

---

# 7. Phase 1 Release Criteria

Phase 1 is complete when:

- Document Ingestion is operational
- Document Repository is operational
- OCR Framework is operational
- Classification Engine is operational
- Extraction Engine is operational
- Validation Engine is operational
- Human Review Workbench is operational
- Workflow Engine is operational
- Enterprise Integrations are operational
- Analytics & Reporting is operational
- security review is complete
- UAT is complete

---

# 8. Agent Mapping Matrix

| Module | Primary Agent | Supporting Agents |
|---|---|---|
| Document Ingestion | Ingestion Agent | Security, QA |
| Document Repository | Ingestion Agent | QA |
| OCR Framework | OCR Agent | Analytics, QA |
| Classification Engine | Classification Agent | QA |
| Extraction Engine | Extraction Agent | QA |
| Validation Engine | Extraction Agent | Security |
| Human Review Workbench | Workflow Agent | Extraction Agent |
| Workflow Engine | Workflow Agent | Security |
| Enterprise Integrations | Integration Agent | QA |
| Analytics & Reporting | Analytics Agent | Security |

---

# 9. Deliverables Produced From Phase 1

This module catalog drives:

- Phase 1 DRS documents
- DRS templates for module work
- UI architecture specification
- integration contract design
- implementation planning
- agent work package decomposition
- development backlog
- test planning
- release planning

---

# 10. Next Document Sequence

After this document, the recommended sequence is:

```text
Phase-1-Module-Catalog.md
↓
DRS Template
↓
Authentication-DRS.md
↓
SSO-DRS.md
↓
RBAC-DRS.md
↓
Tenant-Management-DRS.md
↓
User-Management-DRS.md
```

This is the point where the requirements become detailed enough for AI agents to start generating implementation-ready artifacts.
