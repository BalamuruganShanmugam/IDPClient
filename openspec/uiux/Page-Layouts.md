# Bold IDP
# Page Layouts
# UI/UX Page Layout Specification

Version: 1.0  
Status: Draft Baseline  
Scope: Bold IDP client repository

---

# 1. Purpose

This document defines the approved page layout patterns for Bold IDP.

It complements the architecture by defining how page types should be composed visually.

---

# 2. Layout Types

## 2.1 Dashboard Layout

Use for:

- Home Dashboard
- Analytics

Typical regions:

- top summary cards
- charts
- data tables
- filters

## 2.2 Management Layout

Use for:

- Users
- Tenants
- Organizations
- Roles
- Integrations

Typical regions:

- toolbar
- filters
- grid
- dialogs
- details panel

## 2.3 Form Layout

Use for:

- Settings
- Configuration
- Setup screens

Typical regions:

- form sections
- tabs
- validation area
- action footer

## 2.4 Workbench Layout

Use for:

- Review Workbench
- OCR Viewer
- Extraction Viewer
- Workflow Queue

Typical regions:

- document viewer
- data panel
- validation panel
- actions panel

## 2.5 Standalone Layout

Use for:

- login
- session expired
- error pages
- not found pages

---

# 3. Layout Rules

- page type must determine layout choice
- document-centric screens must use workbench layout patterns
- management screens should favor grid + toolbar composition
- dashboard screens should prioritize summary and insight
- form pages should support sectioned input and validation feedback

---

# 4. Composition Rules

- layouts shall be built using approved wrappers
- layouts shall not repeat feature logic
- page content should remain inside content regions, not the shell
- consistent spacing must be applied across all layout types

---

# 5. Acceptance Criteria

- layouts match their page type
- document-centric pages feel consistent across experiences
- no screen uses an inappropriate shell pattern
