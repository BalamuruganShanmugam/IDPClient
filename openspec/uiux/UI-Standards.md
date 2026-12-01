# Bold IDP
# UI Standards
# UI/UX Specification Baseline

Version: 1.0  
Status: Draft Baseline  
Scope: Bold IDP client repository

---

# 1. Purpose

This document defines the UI/UX rules that govern all Bold IDP client screens.

The goal is to keep generated screens visually consistent, experience-driven, and aligned with the prototype direction.

This document is the source of truth for:

- spacing
- typography
- card layouts
- grid layouts
- toolbar layouts
- button hierarchy
- page chrome
- responsive behavior
- workbench presentation patterns

---

# 2. UI Design Principles

## 2.1 Experience First

Screens shall be designed around user experience, not only around module boundaries.

## 2.2 Document-Centric by Default

Document review and extraction experiences shall prioritize document preview, data panel, and validation panel patterns.

## 2.3 Consistency Over Novelty

Repeated UI patterns shall use shared standards and wrappers rather than custom per-screen styling.

## 2.4 Syncfusion First

Approved Syncfusion controls shall be used as the base UI layer whenever an equivalent exists.

## 2.5 Wrapper Driven

Feature screens shall use Bold IDP wrappers for common composition patterns.

---

# 3. Visual Hierarchy

## 3.1 Spacing Scale

Use a consistent spacing scale across the application.

Recommended scale:

- 4px
- 8px
- 12px
- 16px
- 24px
- 32px
- 40px
- 48px

## 3.2 Typography Hierarchy

### Title

Used for page titles and primary screen headings.

### Section Heading

Used for panel and card headings.

### Body

Used for standard content and descriptions.

### Supporting Text

Used for metadata, hints, and helper text.

### Monospace

Used for IDs, technical values, logs, and code-like values.

## 3.3 Button Hierarchy

### Primary Button

Use for the main action on a page.

### Secondary Button

Use for alternate actions.

### Tertiary Button

Use for low-emphasis actions.

### Destructive Button

Use for irreversible or risky actions.

Rules:

- only one primary action should appear in a local action group
- destructive actions must be visually distinct
- button labels should be verb-driven

## 3.4 Card Layout

Cards shall be used for grouped content, KPIs, summaries, and section-level UI.

Rules:

- use consistent padding
- maintain clear heading, body, and action areas
- do not overload cards with unrelated content

## 3.5 Grid Layout

Grids shall be used for tabular data, operational lists, and management surfaces.

Rules:

- keep headers visible and meaningful
- support filters and row actions where appropriate
- prefer density appropriate to the screen type

## 3.6 Toolbar Layout

Toolbars shall be used for screen actions, filters, search, and context controls.

Rules:

- place high-frequency actions in the toolbar
- keep toolbar actions grouped by intent
- avoid overcrowding toolbars with low-value actions

---

# 4. Layout Standards

## 4.1 Page Shell

All pages shall use a page shell with consistent width, padding, and content rhythm.

## 4.2 Section Rhythm

Sections should follow predictable vertical spacing and alignment.

## 4.3 Panel Composition

Panels may be stacked, split, or tabbed depending on page type.

## 4.4 Responsive Composition

Desktop layouts may use multi-column arrangements.
Tablet layouts should collapse gracefully.
Mobile layouts should preserve usability for supported screens.

---

# 5. Accessibility Standards

The UI shall support:

- keyboard navigation
- readable focus states
- semantic structure
- screen reader support
- sufficient color contrast
- accessible form validation

---

# 6. Implementation Rules

- use approved design tokens
- use approved wrappers
- avoid hardcoded spacing or colors unless explicitly documented
- keep styling predictable and reusable
- screens must follow the page type and layout standards

---

# 7. Acceptance Criteria

- screens look consistent across modules
- layouts follow the approved UI structure
- toolbar, card, and grid patterns remain uniform
- no ad hoc visual design is introduced without approval

---

# 8. UX Acceptance Criteria

✅ Consistent Layouts

✅ Consistent Wrappers

✅ Syncfusion Components Used

✅ Responsive Behavior

✅ Accessibility Compliant

✅ Localization Compliant

✅ No Raw Syncfusion Usage Where Wrapper Exists
