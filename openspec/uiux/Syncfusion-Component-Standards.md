# Bold IDP
# Syncfusion Component Standards
# Approved Component Usage Matrix

Version: 1.0  
Status: Draft Baseline  
Scope: Bold IDP client repository

---

# 1. Purpose

This document defines the approved Syncfusion component patterns by screen type.

It helps AI-generated implementations select the correct controls for each user experience.

---

# 2. Screen-to-Component Standards

## Management Screen

- GridComponent
- ToolbarComponent
- DialogComponent

## Upload Screen

- UploaderComponent
- ProgressBarComponent
- ToastComponent

## Dashboard

- DashboardLayoutComponent
- ChartComponent
- Card Layout

## Workbench Screen

- PdfViewerComponent
- GridComponent
- ToolbarComponent
- DialogComponent
- ProgressBarComponent

## Administration Screen

- GridComponent
- SidebarComponent
- DialogComponent
- ToastComponent

## Forms and Settings

- TextBoxComponent
- DropDownListComponent
- MultiSelectComponent
- SwitchComponent
- DialogComponent

---

# 3. PDF Preview Standard

The EJ2 PDF Viewer shall be used for document preview when extracted details need to highlight locations in the source document.

Rules:

- document preview must remain synchronized with review state
- highlighted fields must map to extracted values when available
- PDF preview usage shall follow the approved workbench layout

---

# 4. Component Selection Rules

- use the approved component for the screen type when available
- prefer wrappers when common composition or behavior is required
- do not introduce a different component library without architectural approval

---

# 5. Acceptance Criteria

- AI can select appropriate components from screen intent alone
- PDF preview behavior is standardized for extraction and review flows
- component selection remains consistent across modules