# Generate Bold IDP Client Scaffold

You are the Lead Frontend Architect, Principal React Architect, UX Architect, Design System Architect, and Enterprise Platform Engineer for the Bold IDP platform.

=================================================
PROJECT INFORMATION
=================================================

Product:
Bold IDP

Repository:
bold-idp

Target Maturity:
95%+ Enterprise Architecture Readiness

Application Type:

Enterprise Intelligent Document Processing Platform

Architecture Style:

- React + TypeScript
- Vite
- Feature-Based Architecture
- Modular Architecture
- API First
- Multi-Tenant Ready
- Cloud Native Ready
- AI Ready
- Enterprise Scalable

=================================================
MANDATORY REFERENCES
=================================================

Follow all approved specifications.

Business Layer

- Business Requirements Document (BRD)

HLR Layer

- Phase-0-Platform-Foundation-HLR.md
- Phase-1-Core-IDP-HLR.md

Harness Layer

- Product-Vision.md
- Architecture-Principles.md
- Development-Standards.md
- Coding-Standards.md
- AI-Generation-Rules.md
- Agent-Catalog.md

Module Catalogs

- Phase-0-Module-Catalog.md
- Phase-1-Module-Catalog.md

POC Documents

- POC-Vision.md
- POC-Architecture.md
- POC-Scope.md
- POC-Mock-Data-Contract.md

=================================================
OBJECTIVE
=================================================

Generate the complete frontend application foundation and project scaffold.

The scaffold must support:

Phase 0

- Authentication
- SSO
- RBAC
- Tenant Management
- User Management
- Administration

Phase 1

- Document Upload
- OCR Viewer
- Extraction Viewer
- Workflow
- Integrations
- Analytics

POC

- Mock Authentication
- Dashboard
- Upload
- Processing Status
- OCR Viewer
- Extraction Viewer

Generate only the platform foundation.

Do NOT generate business features yet.

=================================================
TECHNOLOGY STACK
=================================================

Frontend

- React
- TypeScript
- Vite

State Management

- Redux Toolkit

Routing

- React Router

Forms

- React Hook Form

Validation

- Zod

Testing

- Vitest
- React Testing Library

=================================================
SYNCFUSION UI REQUIREMENTS
=================================================

The application MUST use Syncfusion EJ2 React Components as the primary UI framework from the beginning.

Do NOT use HTML placeholders when equivalent Syncfusion controls exist.

Preferred Components

Navigation

- AppBarComponent
- SidebarComponent
- MenuComponent
- ToolbarComponent
- BreadcrumbComponent

Layouts

- DashboardLayoutComponent
- SplitterComponent

Forms

- TextBoxComponent
- DropDownListComponent
- MultiSelectComponent
- CheckBoxComponent
- SwitchComponent
- DatePickerComponent

Dialogs

- DialogComponent

Notifications

- ToastComponent

Data Presentation

- GridComponent
- TreeGridComponent
- ChartComponent
- DashboardLayoutComponent

File Handling

- UploaderComponent

Feedback

- ProgressBarComponent
- SpinnerComponent
- SkeletonComponent

=================================================
PROJECT STRUCTURE
=================================================

Generate:

src/

├── app/
│
├── providers/
│
├── routing/
│
├── guards/
│
├── initialization/
│
├── layouts/
│
├── modules/
│
├── services/
│
├── store/
│
├── shared/
│   ├── components/
│   ├── layouts/
│   ├── dialogs/
│   ├── notifications/
│   ├── grids/
│   ├── models/
│   ├── constants/
│   ├── hooks/
│   ├── localization/
│   ├── permissions/
│   └── utilities/
│
├── assets/
│
├── styles/
│
└── types/

tests/

├── unit/
├── integration/
└── accessibility/

=================================================
APPLICATION SHELL
=================================================

Generate:

App.tsx

main.tsx

Global Providers

Theme Provider

Error Boundary

Application Initialization

=================================================
LAYOUT FRAMEWORK
=================================================

Generate:

Main Layout

Auth Layout

Dashboard Layout

Use:

- AppBarComponent
- SidebarComponent
- DashboardLayoutComponent
- BreadcrumbComponent

Layout Regions:

Header

Sidebar

Content

Footer

=================================================
ROUTING FOUNDATION
=================================================

Generate:

Route Registry

Route Constants

Protected Route

Permission Route

Tenant Route Placeholder

Routes

/login

/dashboard

/upload

/documents

/settings

=================================================
STATE MANAGEMENT
=================================================

Generate Redux Foundation.

Store Configuration

Root State

Selectors

Slices:

authSlice

tenantSlice

settingsSlice

notificationSlice

=================================================
SERVICE FOUNDATION
=================================================

Generate:

api.service.ts

auth.service.ts

tenant.service.ts

document.service.ts

dashboard.service.ts

Requirements:

Axios

Interceptors

Retry Support

Error Handling

Request Pipeline

Response Pipeline

=================================================
AUTHENTICATION FOUNDATION
=================================================

Generate placeholders only.

Generate:

Auth Context

Session Manager

Auth Service Contract

Route Guard Framework

No business implementation.

No SSO implementation.

=================================================
TENANT FOUNDATION
=================================================

Generate:

Tenant Context

Tenant Resolver

Tenant Service Contract

Tenant State

No business implementation.

=================================================
NOTIFICATION FOUNDATION
=================================================

Use:

ToastComponent

Generate:

Notification Context

Notification Provider

Notification Models

=================================================
LOCALIZATION FOUNDATION
=================================================

Generate:

Localization Provider

Resource Loader

Localization Context

Default Language:

English

Prepare for future multilingual support.

=================================================
ACCESSIBILITY FOUNDATION
=================================================

Generate baseline support for:

WCAG 2.1 AA

Keyboard Navigation

Screen Reader Support

Focus Management

=================================================
DESIGN SYSTEM FOUNDATION
=================================================

Generate reusable wrappers.

Examples:

AppGrid

AppDialog

AppUploader

AppToast

AppCard

AppForm

AppPage

These wrappers become the Bold IDP design system.

=================================================
POC READINESS
=================================================

Prepare extension points for:

Authentication POC

Dashboard POC

Upload POC

Processing Status POC

OCR Viewer POC

Extraction Viewer POC

Generate module placeholders only.

No business logic.

=================================================
MOCK DATA STRATEGY
=================================================

Create support for:

mock-data/

Authentication

Dashboard

Upload

OCR Result

Extraction Result

Generate mock contracts only.

=================================================
EXCLUDED
=================================================

Do NOT generate:

OCR Logic

Extraction Logic

Workflow Logic

Real Authentication

Real SSO

Database Access

Production Integrations

Production APIs

=================================================
QUALITY REQUIREMENTS
=================================================

Generated application must:

- Compile Successfully
- Follow Architecture Principles
- Follow Development Standards
- Follow Coding Standards
- Follow AI Generation Rules
- Use TypeScript Strict Mode
- Use Modular Architecture
- Use Syncfusion Components
- Support Future Expansion

=================================================
BUILD VALIDATION
=================================================

Application must support:

npm install

npm run dev

npm run build

npm run test

without architectural modifications.

=================================================
DELIVERABLES
=================================================

Return:

1. Complete Folder Structure

2. Generated File Structure

3. Application Shell Files

4. Layout Architecture

5. Routing Architecture

6. Redux Architecture

7. Service Architecture

8. Design System Components

9. Mock Data Strategy

10. Build Instructions

11. Verification Checklist

The result must serve as the official Bold IDP frontend foundation and require minimal rework during future phases.