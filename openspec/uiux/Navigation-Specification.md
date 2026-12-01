# Bold IDP
# Navigation Specification
# UI/UX Navigation Baseline

Version: 1.0  
Status: Draft Baseline  
Scope: Bold IDP client repository

---

# 1. Purpose

This document defines the approved navigation hierarchy for the Bold IDP client application.

It is the single source of truth for route group naming, menu structure, and visible navigation entry points.

The reference HTML prototype also establishes the approved shell density: a left grouped navigation rail, a single-line action bar with search and quick actions, and a bottom user/tenant context area.

---

# 2. Navigation Principles

- navigation shall be role-aware
- hidden modules must not be visible
- tenant-specific menus must respect tenant configuration
- navigation should reflect user experience and workflow
- navigation labels must be stable and user friendly
- navigation hierarchy shall map to approved screens and routes
- permissions shall be enforced at the navigation and route layers

---

# 3. Navigation Hierarchy

## Work

- Home Dashboard

## Documents

- Upload
- Repository

## Processing

- OCR Viewer
- Classification Viewer
- Extraction Viewer
- Processing Status

## Review

- Review Queue
- Review Workbench

## Connect

- Integrations

## Operate

- Analytics
- Monitor

## Administration

- Administration Shell
- Users
- Schemas
- AI and LLM
- Roles
- Subscription and usage
- Security log
- IP restrictions
- Data retention

## Shell Actions

- Ask Bold AI
- Upload
- Theme Toggle

---

# 4. Primary Navigation

## Work

- Home Dashboard
- Documents
- Processing
- Review

## Documents

- Documents
- Upload
- Repository

## Processing

- OCR Viewer
- Classification Viewer
- Extraction Viewer
- Processing Status

## Review

- Review Queue
- Review Workbench

## Connect

- Integrations

## Operate

- Analytics
- Monitor

## Administration

- Administration Shell
- Users
- Schemas
- AI and LLM
- Roles
- Subscription and usage
- Security log
- IP restrictions
- Data retention
- Settings

## Shell Context

- Search documents / AI prompt
- Ask Bold AI
- Upload
- Theme toggle
- Active user and tenant summary

## AI Assistant

- AI Assistant

## Schema Designer

- Schema Designer

---

# 5. Route and Permission Map

| Navigation Item | Route Pattern | Primary Permission |
|---|---|---|
| Home Dashboard | /dashboard | dashboard.view |
| Upload | /documents/upload | documents.upload |
| Repository | /documents/repository | documents.view |
| OCR Viewer | /processing/ocr | ocr.view |
| Classification Viewer | /processing/classification | classification.view |
| Extraction Viewer | /processing/extraction | extraction.view |
| Processing Status | /processing/status | processing.view |
| Review Queue | /review/queue | review.work |
| Review Workbench | /review/workbench | review.work |
| Analytics | /analytics | analytics.view |
| Monitor | /monitor | monitor.view |
| Administration Shell | /admin | admin.view |
| Users | /admin/users | users.manage |
| Schemas | /admin/schemas | schemas.manage |
| AI and LLM | /admin/ai-llm | ai.manage |
| Roles | /admin/roles | roles.manage |
| Subscription and usage | /admin/subscription | subscription.view |
| Security log | /admin/security-log | audit.view |
| IP restrictions | /admin/ip-restrictions | security.manage |
| Data retention | /admin/data-retention | settings.manage |

---

# 6. User Context Navigation

- Profile
- Preferences
- Notifications
- Logout
- Active user name and tenant name shall appear together in a single compact line in the lower sidebar context block.

---

# 7. Navigation Rules

## 5.1 Role Awareness

Only navigation entries allowed by role may be shown.

## 5.2 Tenant Awareness

Tenant-specific items shall respect tenant configuration and feature availability.

## 5.3 Experience Grouping

Navigation shall be grouped by experience, not only by backend module.

## 5.4 Shell Layout Rules

- The sidebar shall include a brand block at the top, grouped sections in the middle, and user / tenant context at the bottom.
- The top bar shall keep the search box and action buttons on one row on desktop viewport widths.
- The primary shell shall visually match the approved reference HTML before new module work is introduced.
 - The sidebar shall expose the primary application destinations as actual click targets, not visual placeholders.
 - Each sidebar item shall route to a renderable screen or an approved in-app fallback page.
 - The administration surface shall use a tabbed in-page module pattern rather than nested sidebar items.

## 5.5 Route Consistency

Navigation labels shall map predictably to routes and page titles.

## 5.6 Visibility Rules

Disabled or unauthorized sections shall be hidden rather than shown as dead links.

---

# 8. Navigation-to-Experience Mapping

| Navigation Item | Experience Owner |
|---|---|
| Home Dashboard | Analytics Agent |
| Documents | Extraction Agent |
| Review Workbench | Workflow Agent + Extraction Agent |
| OCR Viewer | OCR Agent |
| Classification Viewer | Classification Agent |
| Extraction Viewer | Extraction Agent |
| Integrations | Integration Agent |
| Monitor | Analytics Agent |
| Administration | Tenant Agent |
| AI Assistant | Analytics Agent |
| Schema Designer | Classification Agent + Extraction Agent |

---

# 9. Acceptance Criteria

- menu hierarchy is consistent across screens
- unauthorized items are hidden
- tenant configuration influences navigation correctly
- route labels and menu labels remain aligned
