# Bold IDP
# WP-001 Application Shell
# Frontend Foundation Implementation Work Package

Version: 1.0  
Status: Approved Baseline  
Repository: bold-idp  
Phase: Foundation / Release 1  
Work Package ID: WP-001  
Module: Application Shell & Design System Foundation

---

# 1. Work Package Metadata

## Work Package Name

Application Shell Foundation

## Type

Foundation

## Delivery Target

Client Application

## Module Name

Application Shell

## Module ID

FND-001

## Priority

P0 – Critical

## Estimated Complexity

Large

## Implementation Status

Approved

## Primary Owner Agent

Identity Agent

## Supporting Agents

- Tenant Agent
- Analytics Agent
- Security Agent
- QA Agent

## Reviewers

- Product
- Architecture
- Security
- UX
- QA

---

# 2. Executive Summary

This work package establishes the enterprise frontend foundation for the Bold IDP platform.

All future modules must be built on top of this application shell.

The approved visual reference for the shell is the shared Bold IDP HTML prototype. The client application shall align the authenticated shell, navigation density, and dashboard landing composition to that reference before expanding additional feature pages.

The implementation should use mock user and tenant data only. No real personal identity values shall be introduced into the shell, sidebar, top bar, or dashboard greeting surfaces.

This work package provides:

- Application bootstrap
- Navigation framework
- Routing framework
- State management foundation
- Syncfusion design system
- Layout framework
- Localization foundation
- Accessibility foundation
- Error handling foundation
- Theme architecture
- Reusable wrapper components
- Reference-aligned shell styling
- Reference-aligned dashboard landing layout
- Reference-aligned review workbench layout
- Reference-aligned documents repository layout
- Reference-aligned analytics layout
- Reference-aligned integrations and monitor surfaces

No business-specific functionality shall be implemented in this work package.

---

# 3. Responsibility Design

## Repository Ownership

Repository:

```text
bold-idp
```

### Owns

- UI Rendering
- Navigation
- Routing
- Layouts
- Redux State
- Validation
- Localization
- Accessibility
- Theme Management
- Syncfusion Wrappers
- Client Services

### Does Not Own

- Authentication APIs
- Database Access
- OCR Engines
- Extraction Engines
- Workflow Execution
- Server Logic
- Infrastructure
- Storage Systems

---

## Agent Ownership

### Primary Agent

Identity Agent

### Owns

- Shell Initialization
- Route Framework
- Navigation Framework
- Session Bootstrap Integration

### Does Not Own

- Business Features
- OCR Logic
- Review Workbench Logic
- Integrations

---

## Work Package Boundary

### Included

- Core Layouts
- Route Architecture
- Shared Components
- Wrapper Components
- State Foundation
- Theme Foundation
- Navigation Framework
- Localization Framework
- Error Handling Framework
- Accessibility Framework
- Reference HTML parity for shell, sidebar, and top bar
- Reference HTML parity for dashboard hero, KPI row, and action cards
- Reference HTML parity for review workbench structure
- Reference HTML parity for documents repository and operation screens

### Excluded

- Authentication Business Logic
- OCR Logic
- Extraction Logic
- Review Workbench
- Workflow Logic
- Document Processing

### Visual Reference Rule

The application shell shall adopt the approved reference HTML layout patterns for:

- left grouped navigation rail
- sticky top action bar with search and quick actions
- brand block and tenant / user summary placement
- dashboard information density
- review workbench three-pane composition
- document repository table presentation
- analytics and monitor overview cards

---

## Responsibility Enforcement Rule

Any implementation crossing repository, module, or agent boundaries must be stopped and re-evaluated before development continues.

---

# 4. Business Goal

Establish a production-ready frontend architecture capable of supporting:

- Enterprise Document Processing
- Administration
- Review Workbenches
- Dashboards
- Analytics
- Future AI Experiences

Without requiring architectural rework during Phase 0 or Phase 1 implementation.

---

# 5. User Value

Users should receive:

- Consistent navigation
- Fast application startup
- Professional enterprise UI
- Predictable interactions
- Accessible experiences
- Responsive layouts

---

# 6. Platform Value

Provides reusable infrastructure for:

- Authentication
- SSO
- RBAC
- Tenant Management
- User Management
- Upload
- OCR Viewer
- Extraction Viewer
- Review Workbench
- Workflow
- Analytics

---

# 7. References

## Architecture

- Frontend Architecture Principles v1.3
- UI Standards
- Design Tokens
- Syncfusion Theme Standards
- Syncfusion Component Standards
- Syncfusion Wrappers
- Navigation Specification
- Workbench Guidelines
- Screen Catalog

## Standards

- Development Standards
- Coding Standards
- AI Generation Rules

## Product

- BRD
- Phase 0 HLR
- Phase 1 HLR

---

# 8. Personas Covered

## Primary Users

- Business User
- Reviewer
- Approver

## Secondary Users

- Auditor
- Support User

## Administrative Users

- Tenant Administrator
- Platform Administrator

---

# 9. User Stories Covered

| User Story | Description |
|------------|-------------|
| US-001 | User navigates the application consistently |
| US-002 | User experiences predictable layouts |
| US-003 | User experiences responsive navigation |
| US-004 | User accesses authorized modules |
| US-005 | User receives accessible experiences |

---

# 10. Functional Requirements Covered

| ID | Requirement |
|----|-------------|
| FR-SHELL-001 | Application Bootstrap |
| FR-SHELL-002 | Navigation Framework |
| FR-SHELL-003 | Layout Framework |
| FR-SHELL-004 | Routing Framework |
| FR-SHELL-005 | Redux Foundation |
| FR-SHELL-006 | Theme Framework |
| FR-SHELL-007 | Localization Framework |
| FR-SHELL-008 | Accessibility Framework |
| FR-SHELL-009 | Error Handling Framework |
| FR-SHELL-010 | Syncfusion Wrapper Framework |

---

# 11. Business Rules Covered

## BR-SHELL-001

Every screen shall render inside an approved layout.

## BR-SHELL-002

All navigation shall be route-driven.

## BR-SHELL-003

Approved Syncfusion controls must be used.

## BR-SHELL-004

Localization is mandatory.

## BR-SHELL-005

Accessibility is mandatory.

---

# 12. Screen Catalog Coverage

| Screen ID | Screen Name |
|------------|-------------|
| SCR-001 | Authentication |
| SCR-002 | Dashboard |
| SCR-003 | Upload |
| SCR-004 | Repository |
| SCR-005 | OCR Viewer |
| SCR-006 | Extraction Viewer |
| SCR-007 | Review Workbench |
| SCR-008 | Workflow Queue |
| SCR-009 | User Management |
| SCR-010 | Tenant Management |
| SCR-011 | Administration |
| SCR-012 | Settings |

---

# 13. Application Shell Architecture

## Authenticated Layout

### Regions

- App Header
- Global Search
- Sidebar Navigation
- Breadcrumb Bar
- Context Toolbar
- Main Content
- Notification Center
- Footer

---

## Administration Layout

### Regions

- Header
- Administration Navigation
- Content Panel
- Action Panel

---

## Workbench Layout

### Regions

- Left Panel → Document Preview
- Center Panel → Data Workspace
- Right Panel → Validation & Actions

---

# 14. Page Type Classification

## Dashboard Pages

### Components

- DashboardLayoutComponent
- ChartComponent
- GridComponent

---

## Management Pages

### Components

- GridComponent
- ToolbarComponent
- DialogComponent

---

## Form Pages

### Components

- AppForm
- Tabs
- Sections

---

## Workbench Pages

### Components

- SplitterComponent
- Tabs
- Panels
- Document Preview

---

# 15. Syncfusion Component Requirements

## Navigation

- AppBarComponent
- SidebarComponent
- ToolbarComponent
- BreadcrumbComponent

## Dashboard

- DashboardLayoutComponent

## Data

- GridComponent
- TreeGridComponent

## Forms

- TextBoxComponent
- DropDownListComponent
- MultiSelectComponent
- DatePickerComponent

## Dialogs

- DialogComponent

## Notifications

- ToastComponent

## Upload

- UploaderComponent

## Progress

- ProgressBarComponent

---

# 16. Required Wrapper Components

Mandatory reusable wrappers:

```text
AppShell

AppPage

AppGrid

AppDialog

AppUploader

AppToolbar

AppCard

AppForm

AppPanel

AppNavigation

AppDashboardLayout

AppManagementLayout

AppWorkbenchLayout
```

No feature module may bypass wrapper components without architecture approval.

---

# 17. Folder Structure Deliverables

```text
src/

├── app/
├── assets/
├── layouts/
├── modules/
├── pages/
├── routes/
├── services/
├── store/
├── hooks/
├── shared/
│   ├── components/
│   ├── dialogs/
│   ├── forms/
│   ├── grids/
│   ├── navigation/
│   ├── notifications/
│   ├── upload/
│   └── workbench/
├── theme/
├── types/
├── utilities/
└── styles/
```

This structure becomes frozen after implementation.

---

# 18. State Management Deliverables

## Global State

### authSlice

Authentication Context

### tenantSlice

Tenant Context

### settingsSlice

Preferences

### notificationSlice

Notifications

---

## Persisted State

- Theme Preference
- Language Preference
- Tenant Preference

---

## Transient State

- Dialog State
- Loading State
- Navigation State

---

# 19. Route Deliverables

## Public Routes

```text
/login
/forgot-password
/reset-password
```

## Protected Routes

```text
/dashboard

/documents/*

/review/*

/analytics/*

/admin/*
```

## Error Routes

```text
/403

/404

/500
```

---

# 20. Route Hierarchy

```text
Dashboard

Documents
 ├── Upload
 ├── Repository

Processing
 ├── OCR
 ├── Extraction

Review
 ├── Workbench

Analytics

Administration
 ├── Users
 ├── Tenants
 ├── Organizations
 ├── Audit
 ├── Configuration
```

---

# 21. Client Service Deliverables

Generate:

```text
api.service

auth.service

tenant.service

dashboard.service

notification.service

document.service
```

Contract-first only.

---

# 22. View Model Deliverables

```text
Server DTO
      ↓
View Model
      ↓
Page Model
```

Required:

- Base View Models
- Page View Models
- Grid View Models

---

# 23. Security Requirements

Must support:

- Route Guards
- Role Guards
- Tenant Guards
- Secure Navigation

Must not:

- Store Secrets
- Log Tokens
- Expose Sensitive Data

---

# 24. Accessibility Requirements

Target:

WCAG 2.1 AA

Mandatory:

- Keyboard Navigation
- Screen Reader Support
- Focus Management
- Accessible Validation

---

# 25. Localization Requirements

Mandatory:

- Resource-Based Localization
- No Hardcoded Strings
- Date Formatting
- Currency Formatting
- Number Formatting

---

# 26. Responsive Requirements

## Desktop

Required

## Tablet

Required

## Mobile

Required:

- Authentication
- Dashboard
- Upload

Optional:

- Large Workbench Screens

---

# 27. Non-Functional Requirements

## Performance

Initial Render:

```text
< 3 seconds
```

Navigation:

```text
< 1 second
```

## Reliability

Graceful Failure Recovery

## Maintainability

Reusable Architecture

## Scalability

Module-Based Expansion

---

# 28. Deliverables

## UI

✅ Application Shell

✅ Layouts

✅ Navigation

✅ Wrapper Components

## State

✅ Redux Foundation

## Routing

✅ Route Framework

✅ Route Guards

## UX

✅ Theme

✅ Localization

✅ Accessibility

---

# 29. Acceptance Criteria

✅ Application shell renders successfully

✅ Navigation operational

✅ Routing operational

✅ Dashboard route structure created

✅ Administration route structure created

✅ Workbench layout available

✅ Syncfusion wrappers available

✅ Redux operational

✅ Localization operational

✅ Accessibility validated

✅ Responsive layouts verified

---

# 30. Risk Register

### RISK-001

Layout inconsistency

Mitigation:

Centralized layouts

### RISK-002

Theme drift

Mitigation:

Design tokens

### RISK-003

Navigation drift

Mitigation:

Centralized routes

### RISK-004

Accessibility regressions

Mitigation:

Accessibility validation

### RISK-005

Wrapper bypassing

Mitigation:

Architecture review

---

# 31. AI Generation Instructions

## Generate

- Application Shell
- Layouts
- Navigation
- Routing
- State Foundation
- Wrapper Components
- Theme Foundation
- Localization Foundation
- Error Pages

## Do Not Generate

- Authentication Logic
- Upload Logic
- OCR Logic
- Extraction Logic
- Workflow Logic

---

# 32. Implementation Readiness

Prerequisites

✅ Architecture Approved

✅ UI Standards Approved

✅ Navigation Approved

✅ Agent Catalog Approved

✅ Work Package Approved

Ready For Implementation

**YES**

---

# 33. Next Work Packages

```text
WP-002 Authentication

WP-003 SSO

WP-004 Dashboard

WP-005 Upload Experience

WP-006 Document Repository

WP-007 OCR Viewer

WP-008 Extraction Viewer

WP-009 Review Workbench
```

---

# 34. Review & Approval

| Role | Status |
|--------|--------|
| Product | Pending |
| Architecture | Pending |
| Engineering | Pending |
| QA | Pending |
| Security | Pending |

---

# 35. Governance Controls

## Architecture Governance

The implementation must comply with:

- Frontend Architecture Principles
- UI Standards
- Design Tokens
- Navigation Specification
- Workbench Guidelines
- Syncfusion Component Standards

No deviation is permitted without architecture approval.

---

## Design Governance

The application shell must:

- Use approved layouts
- Use approved navigation
- Use approved wrappers
- Use approved Syncfusion controls

---

## Security Governance

The implementation must:

- Pass Security Agent review
- Pass dependency scanning
- Pass secret scanning

---

## Accessibility Governance

Must achieve:

WCAG 2.1 AA Compliance

Before release approval.

---

# 36. Definition of Done

The work package is complete only when:

✅ Application shell implemented

✅ Navigation implemented

✅ Layout framework implemented

✅ Redux foundation implemented

✅ Routing framework implemented

✅ Syncfusion wrappers implemented

✅ Localization framework implemented

✅ Accessibility validated

✅ Architecture review completed

✅ Unit tests completed

✅ QA sign-off completed

✅ Documentation updated

---

# 37. Release Readiness

## Build

✅ npm install successful

✅ npm run build successful

✅ npm run test successful

---

## Quality

✅ No lint errors

✅ No architecture violations

✅ No accessibility violations

---

## Security

✅ Security review completed

✅ No hardcoded secrets

---

## Documentation

✅ Work package documented

✅ Architecture updated

---

## Release

✅ Approved for module integration

---

# 38. Technical Debt Policy

Not Allowed

- Hardcoded routes
- Hardcoded permissions
- Direct Syncfusion usage when wrappers exist
- Untracked TODO items
- Inline styles

Allowed

- Approved backlog items
- Architecture-reviewed exceptions

All technical debt must be tracked.

---

# 39. Future Compatibility

The application shell must support:

Phase 0

- Authentication
- SSO
- RBAC
- Tenant Management

Phase 1

- Upload
- OCR Viewer
- Extraction Viewer
- Review Workbench

Future

- AI Copilot
- Document Chat
- Contract Intelligence
- RAG Search
- Workflow Designer

No shell redesign should be required.

---


### Status

✅ **Approved Baseline Work Package**

✅ **Production Implementation Ready**

✅ **Use this version as the official WP-001.**

