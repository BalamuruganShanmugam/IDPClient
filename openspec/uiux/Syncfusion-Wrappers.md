# Bold IDP
# Syncfusion Wrappers
# UI/UX Wrapper Specification

Version: 1.0  
Status: Draft Baseline  
Scope: Bold IDP client repository

---

# 1. Purpose

This document defines the mandatory wrapper components used by Bold IDP.

Direct use of Syncfusion controls outside these wrappers is prohibited unless a documented exception exists.

---

# 2. Wrapper Rules

- wrappers shall standardize appearance and behavior
- feature components shall use wrappers instead of raw controls
- wrappers shall encapsulate approved Syncfusion controls
- wrappers may add accessibility, spacing, and composition defaults
- wrappers should reduce repeated UI implementation

---

# 3. Mandatory Wrappers

## AppGrid

Use for tabular and management surfaces.

## AppDialog

Use for modal and confirmation experiences.

## AppUploader

Use for upload interactions and file intake.

## AppCard

Use for grouped content, summaries, and panels.

## AppPage

Use for top-level page chrome and consistent page structure.

## AppToolbar

Use for page actions, filters, and context controls.

## AppForm

Use for structured forms and validation flows.

## AppPdfViewer

Use for document preview when extracted details need to highlight against the source document.

---

# 4. Prohibited Pattern

- do not place raw Syncfusion controls directly inside feature screens when a wrapper exists
- do not duplicate wrapper-level behavior in feature components
- do not bypass wrappers for styling convenience

---

# 5. Approved Mapping Examples

- GridComponent → AppGrid
- DialogComponent → AppDialog
- UploaderComponent → AppUploader
- ToolbarComponent → AppToolbar
- Form composition → AppForm
- Page shell composition → AppPage
- Card patterns → AppCard
- PdfViewerComponent → AppPdfViewer

---

# 6. Acceptance Criteria

- wrapper usage is consistent across modules
- feature screens remain implementation-light
- Syncfusion usage stays aligned to the approved UI system
- document preview highlighting uses the approved PDF viewer wrapper when needed
