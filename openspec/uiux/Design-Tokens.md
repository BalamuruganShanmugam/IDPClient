# Bold IDP
# Design Tokens
# UI/UX Token Specification

Version: 1.0  
Status: Draft Baseline  
Scope: Bold IDP client repository

---

# 1. Purpose

This document defines the design tokens used by the Bold IDP UI.

Tokens shall be the single source of truth for colors, spacing, typography, radius, shadows, and semantic status colors.

---

# 2. Token Categories

- Colors
- Spacing
- Shadows
- Typography
- Border Radius
- Status Colors

---

# 3. Color Tokens

## Core Colors

- Primary
- Primary Strong
- Background
- Surface
- Surface Strong
- Border
- Text
- Muted Text

## Status Colors

- Danger
- Warning
- Success
- Info

---

# 4. Spacing Tokens

Use a consistent spacing scale.

Recommended values:

- 4
- 8
- 12
- 16
- 24
- 32
- 40
- 48

---

# 5. Typography Tokens

## Font Families

- Primary Font
- Monospace Font

## Font Sizes

- Small
- Body
- Section
- Title
- Display

## Font Weights

- Regular
- Medium
- Semibold
- Bold

---

# 6. Border Radius Tokens

- Small
- Medium
- Large
- Pill

---

# 7. Shadow Tokens

- None
- Subtle
- Medium
- Elevated

---

# 8. Semantic Usage Rules

- tokens shall be used instead of ad hoc values
- colors must support accessibility contrast
- status colors must be used consistently across modules
- spacing must remain system-driven

---

# 9. Implementation Guidance

- expose tokens through CSS variables or theme variables
- keep token names stable
- do not hardcode screen-specific color values in feature components

---

# 10. Acceptance Criteria

- all major UI values can be traced to a token
- tokens remain reusable across pages and wrappers
- no visual inconsistency is introduced by local styling
