# Bold IDP
# Frontend Architecture Principles
# Enterprise Frontend Architecture Specification

Version: 1.4  
Status: Approved Baseline  
Owner: Architecture Team  
Purpose: Define the frontend architecture principles, technology standards, module boundaries, and implementation constraints for the Bold IDP client application.

---

# 1. Purpose

This document establishes the architectural foundation for the Bold IDP client application.

The Bold IDP repository contains only the frontend implementation, so this document focuses on the React-based client architecture and the rules that govern its structure.

All future frontend deliverables must align with this document:

- Product Vision OpenSpec
- Phase 0 Platform Foundation OpenSpec
- Phase 1 Core IDP OpenSpec
- UI/UX Specifications
- Frontend Component Design
- State Management Design
- Routing Design
- Theme and Styling Rules
- API Communication Rules
- Build and Deployment Rules

This document acts as the authoritative reference for frontend architectural decisions.

---

# 2. Frontend Architecture Vision

Bold IDP shall be an enterprise-grade, React-based frontend application designed to support:

- document processing user experiences
- workflow-driven screens
- review and approval workbenches
- administration and configuration pages
- enterprise integrations through backend APIs
- future AI-assisted user experiences

The frontend architecture must prioritize:

- usability
- consistency
- maintainability
- performance
- accessibility
- security integration
- modularity
- testability

---

# 3. Frontend Architectural Principles

## AP-001 Component and Feature First

All UI capabilities shall be organized by feature and reusable component boundaries.

Requirements:

- feature modules
- reusable shared components
- layout components
- page components
- domain-aligned folders

---

## AP-002 State Managed by Design

Application state shall be managed explicitly and predictably.

Requirements:

- Redux Toolkit for application state
- local component state for isolated UI concerns
- predictable state slices
- derived state through selectors

---

## AP-003 Route Driven Navigation

Navigation shall be defined through a centralized routing model.

Requirements:

- React Router
- protected routes
- lazy loaded route groups
- route-level access checks
- clear navigation hierarchy

---

## AP-004 Form and Validation Discipline

Forms shall be implemented consistently and validated deterministically.

Requirements:

- React Hook Form for form state
- Zod for schema validation
- shared field and validation patterns
- reusable form components

---

## AP-005 Design System Alignment

The frontend shall use Syncfusion React Controls and a consistent visual system.

Requirements:

- Syncfusion React controls
- shared theme tokens
- reusable typography and spacing rules
- consistent input and grid styling

---

## AP-006 API-Centric Client

The frontend shall communicate with backend services through a controlled API layer.

Requirements:

- service wrapper layer
- centralized HTTP client
- typed request and response models
- consistent error handling
- no direct data access from UI components

---

## AP-007 Security Integrated, Not Embedded

Security behavior shall be integrated through app services and guards rather than hardcoded into UI flows.

Requirements:

- authentication session handling
- route guards
- token handling rules
- role-aware rendering
- secure configuration management

---

## AP-008 Configuration Over Hardcoding

Frontend behavior should be configurable without source code changes wherever practical.

Examples:

- environment-specific endpoints
- feature flags
- tenant branding
- display labels
- locale and theme settings

---

## AP-009 Modular and Extensible

The client shall be implemented as an extensible modular application.

Benefits:

- isolated development
- independent testing
- clearer ownership
- easier AI-assisted generation

---

## AP-010 Responsibility Boundaries

Responsibility boundaries shall be explicit and enforced at the architecture layer.

### Client Repository (bold-idp)

Owns:

- UI
- routing
- state management
- validation
- user experience
- dashboards
- review experience

Does Not Own:

- OCR processing
- extraction engine implementation
- workflow execution
- database access
- authentication services

### Server Repository (bold-idp-server)

Owns:

- APIs
- OCR processing
- classification
- extraction
- workflow engine
- integration services

Does Not Own:

- UI rendering
- client routing
- client state

### Enforcement Rule

If implementation scope crosses these boundaries, the work must stop and be reassigned or split before implementation proceeds.

---

# 4. UI Design System

## 4.1 UI Theme and Visual Design System

### Theme Strategy

Bold IDP shall use Syncfusion EJ2 themes as the primary visual foundation.

Approved Themes:

- Fluent 2 (Default)
- Fluent 2 Dark
- Material 3 (Optional Future)
- Bootstrap 5.3 (Optional Future)

Phase 0 and Phase 1 shall use Fluent 2 as the official design baseline.

## 4.2 Design System Layers

The Bold IDP UI shall be built in three layers:

### Level 1: Syncfusion Controls

Use approved Syncfusion React controls as the lowest UI primitive layer.

### Level 2: Bold IDP Wrappers

Create reusable application wrappers that standardize layout, spacing, labels, and behavior.

Examples:

- AppGrid
- AppDialog
- AppUploader
- AppPage
- AppCard
- AppForm
- AppToolbar

### Level 3: Feature Components

Feature components shall compose wrappers and controls to solve domain-specific needs.

Examples:

- DocumentGrid
- ReviewPanel
- TenantSelector

## 4.3 Approved Component Mapping

The following Syncfusion controls are approved as primary mappings for common UI needs:

### Navigation

- SidebarComponent
- AppBarComponent
- ToolbarComponent

### Forms

- TextBoxComponent
- DropDownListComponent
- MultiSelectComponent

### Dialogs

- DialogComponent

### Notifications

- ToastComponent

### Dashboard

- DashboardLayoutComponent

### Charts

- ChartComponent

### Grid

- GridComponent

### Upload

- UploaderComponent

### Progress

- ProgressBarComponent

### Document Preview

- PdfViewerComponent

## 4.4 Component Mapping Rules

- use approved controls when an equivalent exists
- create a Bold IDP wrapper when the same pattern repeats across modules
- keep feature components dependent on wrappers, not raw page-specific markup
- avoid introducing alternative UI libraries without architectural approval
- use the EJ2 PDF Viewer for document preview when extracted details must highlight against source content

---

# 5. Application Shell Architecture

The application shell shall define distinct layout regions for each major experience type.

## 5.1 Authenticated Layout

Authenticated screens shall use a consistent shell with these regions:

- App Header
- Primary Navigation
- Breadcrumb Bar
- Context Toolbar
- Content Area
- Notification Area
- Footer

## 5.2 Administration Layout

Administration screens shall use a management-oriented shell with these regions:

- Header
- Left Navigation
- Content Panel
- Action Panel

## 5.3 Workbench Layout

Document-centric workbench screens shall use a specialized shell with these regions:

- Document Viewer
- Extraction Panel
- Validation Panel
- Actions Panel

The Document Viewer region shall use the EJ2 PDF Viewer when the screen requires highlighted extraction or review synchronization.

## 5.4 Layout Rules

- layout selection shall be driven by route type and page intent
- review and viewer experiences shall not reuse generic CRUD shells when a workbench layout is more appropriate
- shell regions shall be implemented with reusable layout components, not duplicated inside page components

---

# 6. View Model Strategy

The frontend shall not bind backend DTOs directly to the UI when transformation is required.

## View Model Flow

Server DTO → View Model → Page Model

## Rules

- never bind DTO directly to UI if the UI needs transformation
- create specific View Models when the page shape differs from the server contract
- keep page models focused on screen behavior and rendering needs
- keep mapping logic in services, adapters, or dedicated mappers

---

# 7. Responsive Design Strategy

## Target Breakpoints

- Desktop: 1440px and above
- Tablet: 768px to 1439px
- Mobile: below 768px

## Priority

- Desktop first

## Phase 1 Support

- Desktop support is required
- Tablet support is required
- Mobile support is optional for workbench screens

## High Priority Screens

The following screens shall be responsive by design:

- Review Screens
- OCR Screens
- Upload Screens

## Rules

- use fluid layouts and breakpoint-aware containers
- preserve workbench usability on tablet widths
- do not sacrifice information density on desktop screens

---

# 8. POC Development Strategy

POC modules shall use production-grade client architecture with mock business data only.

## POC Rules

- use mock services for business data
- use production routing
- use production state management
- use production layouts
- use production design system wrappers
- only processing logic may be mocked

## POC Boundaries

- mock authentication flows are permitted
- mock upload and review data are permitted
- real backend processing is not permitted
- real OCR or extraction engines are not permitted

---

# 9. Page Design Types

## 9.1 Dashboard Pages

Examples:

- Dashboard
- Analytics

Use:

- DashboardLayoutComponent
- ChartComponent
- Cards

## 9.2 Management Pages

Examples:

- Users
- Tenants
- Organizations

Use:

- GridComponent
- ToolbarComponent
- DialogComponent

## 9.3 Form Pages

Examples:

- Settings
- Configuration

Use:

- AppForm
- Tabs
- Sections

## 9.4 Workbench Pages

Examples:

- OCR
- Extraction
- Review

Use:

- SplitterComponent
- Panels
- Tabs
- Document Preview

## 9.5 Page Type Rules

- page type shall be selected before implementation begins
- page layouts shall follow the approved type rather than ad hoc composition
- document-centric screens shall prefer workbench page rules over generic form or dashboard patterns

---

# 10. Document Experience Standard

All document-centric screens shall use a consistent three-zone interaction model.

## Standard Regions

- Left: Document Preview
- Center: Data
- Right: Validation / Confidence / Actions

## Applicable Screens

- Document Upload
- OCR Viewer
- Extraction Viewer
- Review Workbench
- Workflow Approvals

## Rules

- document-centric screens shall preserve the preview-data-actions mental model
- extraction and review screens shall prioritize side-by-side analysis
- validation and confidence signals shall remain visible without hiding the document preview

---

# 11. Syncfusion Adoption Rule

During POC and Phase 0, 100% of major UI widgets shall use approved Syncfusion components unless no equivalent exists.

## Mandatory Mappings

- Data Grid → GridComponent
- Upload → UploaderComponent
- Dialog → DialogComponent
- Notifications → ToastComponent
- Dashboard → DashboardLayoutComponent
- Progress → ProgressBarComponent

## Rules

- do not replace approved Syncfusion widgets with plain HTML when a suitable control exists
- custom wrappers are allowed, but they must wrap approved Syncfusion components
- exceptions require architecture approval and a documented rationale

---

# 12. Frontend Technology Stack

## Core Stack

- React
- TypeScript
- Redux Toolkit
- React Router
- React Hook Form
- Zod
- Syncfusion React Controls

## Supporting Technologies

- HTML5
- CSS modules or scoped stylesheet strategy
- design tokens via CSS variables or theme files
- typed API services
- linting and formatting tooling

---

# 13. Folder Structure

The frontend repository shall use a feature-oriented structure.

```text
src/

├── app
├── assets
├── layouts
├── modules
├── pages
├── routes
├── services
├── store
├── hooks
├── shared
├── theme
├── types
├── utilities
└── styles
```

## Folder Responsibilities

- app: bootstrap, providers, app shell
- assets: images, icons, static files
- layouts: reusable page shells and regions
- modules: feature-aligned business modules
- pages: route-level pages
- routes: route definitions and guards
- services: API client wrappers and integrations
- store: Redux Toolkit slices and store setup
- hooks: reusable custom hooks
- shared: reusable components and utilities
- theme: tokens, palettes, Syncfusion theme integration
- types: shared TypeScript types and contracts
- utilities: helper functions
- styles: global styling and common CSS rules

---

# 14. State Management Strategy

## Global State

Use Redux Toolkit for application-wide state such as:

- authenticated user context
- tenant context
- navigation and UI state
- selected document or workflow state
- cross-page filters and preferences

## Local State

Use local component state for:

- form widget state
- temporary dialog state
- transient UI interactions

## State Rules

- keep slices small and purposeful
- avoid duplicating server state unnecessarily
- use selectors for read access
- keep async logic in services or thunks

---

# 15. Routing Strategy

## Routing Principles

- route definitions shall be centralized
- feature routes shall be lazy loaded where practical
- protected routes shall enforce access rules
- route layout shall reflect product workflow

## Route Categories

- public routes
- authenticated routes
- tenant-scoped routes
- admin routes
- workbench routes

## Routing Rules

- keep route metadata typed
- avoid routing logic inside deeply nested components
- keep redirect logic in route guards or layout controllers

---

# 16. Navigation Architecture

## Primary Navigation

- Dashboard
- Upload
- Repository
- Processing
- Review Workbench
- Workflow
- Reports
- Administration

## Administration Navigation

- Users
- Roles
- Tenants
- Organizations
- Audit
- Configuration

## User Context Navigation

- Profile
- Preferences
- Notifications
- Logout

## Navigation Rules

- navigation is role-aware
- hidden modules must not be visible
- tenant-specific menus must respect tenant configuration

---

# 17. Component Structure

## Component Layers

### App Shell

Top-level providers, initialization, session loading, and global state bootstrapping.

### Layout Components

Shells for authenticated pages, administration pages, and workbench pages.

### Page Components

Route-level containers that coordinate modules and services.

### Feature Components

Domain-specific components inside a module.

### Shared Components

Reusable components used across modules.

## Component Rules

- prefer composition over inheritance
- keep UI components presentational where possible
- isolate data fetching from display components
- use typed props and explicit contracts

---

# 18. Theme Architecture

## Theme Principles

- one design system for the application
- consistent Syncfusion styling
- theme tokens for colors, spacing, radius, and typography
- tenant branding support where required

## Theme Implementation

- use shared theme tokens in the theme folder
- prefer CSS variables for runtime theme values
- avoid hardcoded colors in feature components
- centralize dark/light or branded variants

## Theme Rules

- the application shell must load the active theme before rendering critical screens
- tenant branding must not break accessibility contrast requirements
- theme changes must not require component rewrites

---

# 19. Security Integration

## Client Security Responsibilities

The frontend shall:

- initiate authentication flows
- store tokens securely according to the selected auth model
- guard protected routes
- hide unauthorized actions from the UI
- avoid storing secrets in source code

## Security Constraints

- do not embed client secrets in the browser
- do not access protected APIs without the auth layer
- do not rely on UI hiding as the only authorization control
- do not log sensitive tokens or secrets

## Security Integration Points

- Microsoft Entra ID
- OpenID Connect
- SAML-based sign-in flows where supported by the backend auth layer

---

# 20. AI Experience Layer

Future AI modules shall operate through approved APIs and client workflows.

## Rules

- consume APIs through the service layer
- do not access databases directly
- do not bypass workflow rules
- do not bypass role or tenant constraints
- do not bypass review or approval steps

## Examples

- AI Copilot
- Document Chat
- Contract Assistant
- AI Search
- Summaries

---

# 21. API Communication Model

## Communication Principles

- all server communication shall pass through a dedicated service layer
- requests and responses shall be typed
- error handling shall be centralized
- loading and retry patterns shall be consistent

## API Layer Rules

- use one HTTP client abstraction
- use interceptors or middleware for auth headers and error handling
- map server DTOs to frontend view models when needed
- keep API contracts stable and version-aware

## Client Data Rules

- UI components shall not call fetch endpoints directly when a service abstraction exists
- server state should not be duplicated across components without reason
- request cancellation and timeout behavior should be standardized

---

# 22. Build and Deployment Strategy

## Build Strategy

The frontend should be built as a modern static web application using the repository’s selected React build toolchain.

Expected build behaviors:

- TypeScript compilation
- bundling for production
- environment-based configuration
- linting and formatting validation
- test execution in CI

## Deployment Strategy

The frontend shall be deployable to standard web hosting targets such as:

- static hosting
- CDN-backed hosting
- cloud web hosting

## Build and Release Rules

- build artifacts must be reproducible
- environment variables must be externalized
- deployment configuration must not hardcode secrets
- release builds must be optimized for production

---

# 23. Performance and Reliability

## Performance

The frontend should:

- render efficiently for workbench and dashboard screens
- support code splitting for large features
- minimize unnecessary re-renders
- use virtualization where large tables or lists are involved

## Reliability

The frontend should:

- handle API failures gracefully
- provide clear error states
- preserve user input where possible
- recover session state safely after refresh when supported

---

# 24. Accessibility and Usability

The client shall support accessible and consistent user experiences.

Requirements:

- keyboard navigation
- readable focus states
- semantic structure
- screen reader friendly patterns
- accessible form validation
- usable color contrast

---

# 25. Development Constraints

The frontend shall:

- prevent tenant data leakage in shared UI state
- prevent direct backend dependency inside presentation components
- prevent hardcoded environment values
- prevent embedded secrets
- prevent inconsistent design system usage

---

# 26. Architecture Governance

Every new frontend module must validate:

- module boundary compliance
- routing compliance
- state management compliance
- API communication compliance
- security integration compliance
- theme compliance
- accessibility compliance

before implementation approval.

---

# 27. Architecture Acceptance Criteria

Architecture is considered approved when:

✅ frontend technology stack approved

✅ folder structure approved

✅ state management strategy approved

✅ routing strategy approved

✅ component structure approved

✅ theme architecture approved

✅ security integration approved

✅ API communication model approved

✅ build and deployment strategy approved

✅ accessibility expectations approved

---

# 28. Downstream Documents

This document drives:

- Frontend Development Standards
- Frontend Coding Standards
- UI/UX Specifications
- State Management Design
- Routing Design
- API Communication Design
- Theme System Design
- Release Planning
- Agent Definitions for frontend tasks
