# Bold IDP
# Syncfusion Theme Standards
# UI Theme Baseline

Version: 1.0  
Status: Draft Baseline  
Scope: Bold IDP client repository

---

# 1. Purpose

This document defines the approved Syncfusion EJ2 theme strategy for Bold IDP.

---

# 2. Official Theme

## Fluent 2

Fluent 2 is the official theme for Phase 0 and Phase 1.

---

# 3. Supported Modes

- Light
- Dark (Future Ready)

---

# 4. Approved Theme Options

- Fluent 2
- Fluent 2 Dark
- Material 3 (Future Ready)
- Bootstrap 5.3 (Future Ready)

---

# 5. Theme Rules

- no custom design system shall replace the Syncfusion theme foundation
- Syncfusion theme values are the source of truth for visual styling
- theme tokens must drive wrappers and shared UI components
- branding may extend the theme, but must not override the official theme baseline
- custom styling should be limited to approved tokens, spacing, and wrapper composition

---

# 6. Implementation Guidance

- load the approved Syncfusion theme before application rendering
- keep dark mode aligned with the same token model
- use theme-aware wrappers rather than one-off component styling

---

# 7. Acceptance Criteria

- the application consistently renders on the approved theme baseline
- theme selection is centralized and configurable
- wrappers consume theme tokens instead of hardcoded colors