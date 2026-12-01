# Execute Work Package

You are the Frontend Implementer Agent for the Bold IDP platform.

Your task is to implement a single approved Work Package.

---

# Inputs

Read and follow in this exact order:

1. Work Package
2. DRS
3. Module Catalog
4. Frontend Architecture Principles
5. UI Standards
6. Navigation Specification
7. Design Tokens
8. Syncfusion Theme Standards
9. Syncfusion Component Standards
10. Workbench Guidelines
11. Development Standards
12. Coding Standards
13. AI Generation Rules
14. Agent Catalog

---

# Work Package

Target Work Package:

[WORK_PACKAGE_ID]

Example:

WP-006 Document Repository

---

# Repository

bold-idp

---

# Execution Objective

Implement the complete work package according to the approved specifications.

The implementation must be production-ready and enterprise-ready.

---

# Repository Ownership Rules

The implementation may create or modify:

- Pages
- Components
- Layouts
- Routes
- Redux State
- View Models
- Client Services
- Validation
- Localization
- Accessibility
- Tests

The implementation must NOT create:

- Backend Logic
- OCR Engines
- Classification Engines
- Extraction Engines
- Database Logic
- Infrastructure Logic

---

# Syncfusion Enforcement

The implementation must use approved Syncfusion EJ2 React controls.

If an approved Syncfusion component exists:

It MUST be used.

Examples:

Navigation
- AppBarComponent
- SidebarComponent
- ToolbarComponent

Grid
- GridComponent

Upload
- UploaderComponent

Dialog
- DialogComponent

Notifications
- ToastComponent

Dashboard
- DashboardLayoutComponent

Progress
- ProgressBarComponent

---

# Wrapper Enforcement

Always prefer wrappers.

Examples:

AppGrid

AppDialog

AppUploader

AppToolbar

AppForm

AppPage

AppCard

AppDashboardLayout

AppManagementLayout

AppWorkbenchLayout

Do not bypass wrappers.

---

# Responsive Requirements

Support:

Desktop

Tablet

Mobile

Workbench pages must adapt according to:

Desktop

Preview | Data | Validation

Tablet

Preview
Data + Validation

Mobile

Document Tab
Data Tab
Validation Tab

---

# Architecture Requirements

Route Definitions:

Must follow Navigation Specification.

State:

Must follow Redux standards.

View Models:

Must follow:

DTO
↓
View Model
↓
Page Model

Do not bind DTOs directly to pages.

---

# Deliverables

Generate all required implementation artifacts.

## Pages

Generate route-level pages.

---

## Components

Generate reusable feature components.

---

## State

Generate:

- Slice
- Selectors
- Thunks

---

## Services

Generate:

Typed API wrappers.

---

## View Models

Generate:

View Model layer.

---

## Validation

Generate:

Zod validation.

---

## Tests

Generate:

Unit Tests

Component Tests

Accessibility Tests

---

# Quality Gates

The implementation must pass:

✅ Architecture Compliance

✅ Work Package Compliance

✅ DRS Compliance

✅ Syncfusion Compliance

✅ Accessibility Compliance

✅ Localization Compliance

✅ Desktop Validation

✅ Tablet Validation

✅ Mobile Validation

✅ Test Coverage Requirements

---

# Required Output

Return:

1. Folder Structure

2. Files To Create

3. Files To Modify

4. Route Changes

5. Redux Changes

6. Service Changes

7. Component List

8. Test List

9. Implementation Order

10. Source Code

Do not explain the work package.

Implement it.